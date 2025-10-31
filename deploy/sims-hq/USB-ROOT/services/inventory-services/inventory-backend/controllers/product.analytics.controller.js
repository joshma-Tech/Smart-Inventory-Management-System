// services/inventory-services/inventory-backend/src/controllers/product.analytics.controller.js
'use strict';
const Joi = require('joi');
const dayjs = require('dayjs');
const puppeteer = require('puppeteer');
const {
  Sequelize,
  sequelize,
  InventoryBalance,
  InventoryStatusBucket,
  InventoryLedger, // optional; outflow will be empty if not present
  Location,
  Product,         // optional; header falls back if missing
} = require('../models');

const { get, set, makeKey } = require('../lib/cache');
// top
const fs = require('fs');
const path = require('path');
const asDec = (v) => Number.parseFloat(v || 0) || 0;

const idSchema = Joi.object({
  product_id: Joi.alternatives()
    .try(Joi.number().integer().positive(), Joi.string().trim())
    .required(),
  variant_id: Joi.alternatives()
    .try(Joi.number().integer().positive(), Joi.string().trim())
    .optional(),
});

// --- use controller directly instead of HTTP ---
async function loadInsightsDirect(product_id, variant_id) {
  return new Promise(async (resolve, reject) => {
    const req = { params: { product_id }, query: { variant_id } };
    const res = {
      _status: 200,
      status(c) { this._status = c; return this; },
      json(body) {
        if (this._status && this._status !== 200) {
          return reject(new Error(`HTTP ${this._status}`));
        }
        resolve(body);
      },
    };
    try { await exports.insights(req, res); } catch (e) { reject(e); }
  });
}

// Sum absolute quantity from InventoryLedger using the correct signed column
async function sumLedgerQty(where) {
  const row = await InventoryLedger.findOne({
    where,
    attributes: [[sequelize.fn('SUM', sequelize.col('qty_signed_nos')), 'qty']],
    raw: true,
  });
  // ledgers are negative for OUT, return absolute lifetime qty
  return Math.abs(asDec(row?.qty));
}

/* ─────────────────── TOPLINE: all products ─────────────────── */
exports.topline = async (req, res) => {
  try {
    const cacheKey = await makeKey('pi:topline', {});
    const cached = await get(cacheKey);
    if (cached) return res.json(cached);

    // Sum sellable/non-sellable from balances
    const balAgg = await InventoryBalance.findOne({
      attributes: [
        [sequelize.fn('SUM', sequelize.col('on_hand_nos')), 'sellable'],
        [sequelize.fn('SUM', sequelize.col('offhand_nos')), 'nonsellable'],
        // count of distinct product+variant that have any stock
        [
          sequelize.literal(
            'COUNT(DISTINCT CONCAT(product_id,":",COALESCE(variant_id,"")))'
          ),
          'sku_count',
        ],
      ],
      raw: true,
    });

    // Sum damaged/dead from buckets
    const bucketAgg = await InventoryStatusBucket.findAll({
      attributes: [
        'bucket_code',
        [sequelize.fn('SUM', sequelize.col('qty_nos')), 'qty'],
      ],
      group: ['bucket_code'],
      raw: true,
    });

    const damaged =
      asDec(bucketAgg.find((x) => x.bucket_code === 'DAMAGED')?.qty) || 0;
    const dead =
      asDec(bucketAgg.find((x) => x.bucket_code === 'DEAD')?.qty) || 0;

   // Optional: lifetime flows (if ledger exists)
let netSold = 0;
let scrapped = 0;
try {
  scrapped = await sumLedgerQty({
    movement_type: 'OUT',
    reason_code: 'SCRAP',
    status_flag: 'DAMAGED',
  });

  // adjust this filter if you use a different reason for sales
 netSold = await sumLedgerQty({
  movement_type: 'OUT',
  [Sequelize.Op.or]: [
    { ref_type: 'INVOICE' },
    { sales_invoice_id: { [Sequelize.Op.ne]: null } },
    { reason_code: 'SALE' }, // still count explicit SALE rows
  ],
});
} catch {
  // keep zeros if ledger not available
}

    const data = {
      total_skus_in_stock: Number(balAgg?.sku_count || 0),
      sellable_qty_total: asDec(balAgg?.sellable || 0),
      damaged_qty_total: damaged,
      dead_qty_total: dead,
      net_sold_lifetime: netSold,
      scrapped_lifetime: scrapped,
    };

    await set(cacheKey, data, 60);
    res.json(data);
  } catch (err) {
    console.error('topline error', err);
    res.status(500).json({ error: 'Failed to load topline' });
  }
};

/* ───────────── PER-PRODUCT INSIGHTS (product + variant) ───────────── */
exports.insights = async (req, res) => {
  try {
    const { error, value } = idSchema.validate({
      product_id: req.params.product_id,
      variant_id: req.query.variant_id,
    });
    if (error) return res.status(400).json({ error: error.message });

    const cacheKey = await makeKey('pi:insights', value);
    const cached = await get(cacheKey);
    if (cached) return res.json(cached);

    const whereBal = { product_id: value.product_id };
    const whereBkt = { product_id: value.product_id };
    if (value.variant_id !== undefined) {
      whereBal.variant_id = value.variant_id || null;
      whereBkt.variant_id = value.variant_id || null;
    }

    // Balances per location (sellable/non-sellable)
    const balances = await InventoryBalance.findAll({
      where: whereBal,
      raw: true,
    });

    // Buckets per location (DAMAGED/DEAD/OTHER)
    const buckets = await InventoryStatusBucket.findAll({
      where: whereBkt,
      raw: true,
    });

    // Index balances by location
    const byLoc = new Map(); // location_id -> { sellable, nonsellable, damaged, dead }
    for (const b of balances) {
      const L = b.location_id;
      if (!byLoc.has(L))
        byLoc.set(L, { sellable: 0, nonsellable: 0, damaged: 0, dead: 0 });
      const t = byLoc.get(L);
      t.sellable += asDec(b.on_hand_nos);
      t.nonsellable += asDec(b.offhand_nos);
    }
    for (const s of buckets) {
      const L = s.location_id;
      if (!byLoc.has(L))
        byLoc.set(L, { sellable: 0, nonsellable: 0, damaged: 0, dead: 0 });
      const t = byLoc.get(L);
      const code = String(s.bucket_code || '').toUpperCase();
      if (code === 'DAMAGED') t.damaged += asDec(s.qty_nos);
      else if (code === 'DEAD') t.dead += asDec(s.qty_nos);
      // OTHER ignored in KPIs, but still part of nonsellable already
    }

    // Resolve readable location names + full breadcrumb path (Floor · Zone · Rack · Shelf)
const locIds = Array.from(byLoc.keys());

let locRows = [];
if (locIds.length) {
  locRows = await Location.findAll({
    where: { id: { [Sequelize.Op.in]: locIds } },
    attributes: ['id', 'name', 'full_code', 'path'],
    raw: true,
  });
}

// id -> display label (name/full_code)
const idToLabel = new Map(
  locRows.map((l) => [l.id, l.name || l.full_code || `#${l.id}`])
);

// collect all ancestor ids from path for one-shot fetch
const ancestorIdSet = new Set();
for (const r of locRows) {
  const ids = (r.path || '').split('/').filter(Boolean).map(Number);
  ids.push(r.id);
  ids.forEach((i) => ancestorIdSet.add(i));
}

let ancestorRows = [];
if (ancestorIdSet.size) {
  ancestorRows = await Location.findAll({
    where: { id: { [Sequelize.Op.in]: Array.from(ancestorIdSet) } },
    attributes: ['id', 'name'],
    raw: true,
  });
}
const nameById = new Map(ancestorRows.map((a) => [a.id, a.name]));

// id -> "Floor · Zone · Rack · Shelf"
const longById = new Map();
for (const r of locRows) {
  const ids = (r.path || '').split('/').filter(Boolean).map(Number);
  ids.push(r.id);
  const parts = ids.map((i) => nameById.get(i)).filter(Boolean);
  longById.set(r.id, parts.join(' · '));
}

  // Build response lists
const locations = [];
let sellable = 0, damaged = 0, dead = 0;

for (const [L, t] of byLoc.entries()) {
  const label = idToLabel.get(L) || `#${L}`;        // <-- use idToLabel
  const longLabel = longById.get(L) || label;       // <-- get full breadcrumb

  locations.push({
    location_id: L,
    location: label,
    longLabel,                                      // <-- add to payload
    sellable: Number(t.sellable.toFixed(3)),
    damaged: Number(t.damaged.toFixed(3)),
    dead: Number(t.dead.toFixed(3)),
  });

  sellable += t.sellable;
  damaged  += t.damaged;
  dead     += t.dead;
}

// sort by full path if available
locations.sort((a, b) =>
  (a.longLabel || a.location).localeCompare(
    (b.longLabel || b.location),
    undefined,
    { numeric: true }
  )
);

    const totalCurrent = sellable + damaged + dead;

    // Status mix for pie
    const statusMix = [
      { name: 'Sellable', value: Number(sellable.toFixed(3)) },
      { name: 'Damaged', value: Number(damaged.toFixed(3)) },
      { name: 'Dead', value: Number(dead.toFixed(3)) },
    ].filter((x) => x.value > 0);

// Lifetime flows for this product (+optional variant), based on your removeDamaged/SALE ledgers
let scrappedLT = 0;
let netSoldLT  = 0;
try {
  const base = { product_id: value.product_id };
  if (value.variant_id !== undefined) base.variant_id = value.variant_id || null;

  scrappedLT = await sumLedgerQty({
    ...base,
    movement_type: 'OUT',
    reason_code: 'SCRAP',
    status_flag: 'DAMAGED', // drop this line if you want to count all scraps regardless of flag
  });

  netSoldLT = await sumLedgerQty({
  ...base,
  movement_type: 'OUT',
  [Sequelize.Op.or]: [
    { ref_type: 'INVOICE' },
    { sales_invoice_id: { [Sequelize.Op.ne]: null } },
    { reason_code: 'SALE' },
  ],
});
} catch {}

// Outflow breakdown (uses movement_type/reason_code and qty_signed_nos)
// Outflow breakdown: count invoice-tied OUTs as Sales
let outflow = [];
try {
  const base = { product_id: value.product_id };
  if (value.variant_id !== undefined) base.variant_id = value.variant_id || null;

  const rows = await InventoryLedger.findAll({
    where: base,
    attributes: [
      'movement_type',
      'reason_code',
      // 1 if invoice-tied, else 0
      [sequelize.literal(
        '(CASE WHEN ref_type = "INVOICE" OR sales_invoice_id IS NOT NULL THEN 1 ELSE 0 END)'
      ), 'is_invoice'],
      [sequelize.fn('SUM', sequelize.col('qty_signed_nos')), 'qty'],
    ],
    group: ['movement_type', 'reason_code', 'is_invoice'],
    raw: true,
  });

  const map = new Map();
  for (const r of rows) {
    const qty = Math.abs(asDec(r.qty));
    if (!qty) continue;

    const mt = String(r.movement_type || '').toUpperCase();
    const rc = String(r.reason_code || '').toUpperCase();
    const isInvoice = Number(r.is_invoice) === 1;

    if (mt === 'OUT' && isInvoice) {
      map.set('Sales', (map.get('Sales') || 0) + qty);
    } else if (mt === 'OUT' && rc === 'SCRAP') {
      map.set('Scrap', (map.get('Scrap') || 0) + qty);
    } else if (mt === 'OUT') {
      map.set('Transfers out', (map.get('Transfers out') || 0) + qty);
    }
  }

  outflow = Array.from(map.entries()).map(([name, value]) => ({
    name,
    value: Number(value.toFixed(3)),
  }));
} catch {
  outflow = [];
}

    // Problem shelves: top damaged%
    const problemShelves = locations
      .map((r) => {
        const denom = r.sellable + r.damaged + r.dead;
        const pct = denom > 0 ? Math.round((r.damaged / denom) * 100) : 0;
        return { location: r.location, damagedPct: pct };
      })
      .filter((x) => x.damagedPct > 0)
      .sort((a, b) => b.damagedPct - a.damagedPct)
      .slice(0, 5);
// Water level (best effort: use product min/max if present) + product meta
let headerName = '';
let headerSku = '';
let headerBarcode = null;
let headerDept = null;
let headerCat = null;
let headerImage = null;
let min = 0, max = 0;

try {
  if (Product) {
    const p = await Product.findByPk(value.product_id, { raw: true });

    headerName    = p?.name || p?.product_name || String(value.product_id) || '';
    headerSku     = p?.sku || p?.code || p?.shortcut_code || '';
    headerBarcode = p?.barcode || p?.barcode_number || null;

    // tweak these if your column names differ
    headerDept    = p?.department || p?.department_name || p?.dept_name || null;
    headerCat     = p?.category   || p?.category_name   || p?.cat_name  || null;

    headerImage   = p?.image_url || p?.thumbnail || p?.image_key || null;

    min = asDec(p?.min_stock_nos);
    max = asDec(p?.max_stock_nos);
  }
} catch {}

const current = sellable; // use sellable for gauge by default
const badge =
  max > 0 && current > max ? 'Over max'
  : current < min         ? 'Below min'
  : 'OK';

// unified header with all product details
const header = {
  product_id: value.product_id,
  variant_id: value.variant_id || null,
  locations: locations.length,
  name: headerName,
  sku: headerSku,
  barcode: headerBarcode,
  department: headerDept,
  category: headerCat,
  image_url: headerImage,
};
    const data = {
      header,
      waterLevel: {
        min: Number(min.toFixed(3)),
        current: Number(current.toFixed(3)),
        max: Number(max.toFixed(3)),
        badge,
      },
     kpis: {
  sellable: Number(sellable.toFixed(3)),
  damaged: Number(damaged.toFixed(3)),
  dead: Number(dead.toFixed(3)),
  totalCurrent: Number(totalCurrent.toFixed(3)),
  netSold: Number(netSoldLT.toFixed(3)),
  scrapped: Number(scrappedLT.toFixed(3)),
},
      locations,
      statusMix,
      outflow,
      problemShelves,
    };

    await set(cacheKey, data, 5);
    res.json(data);
  } catch (err) {
    console.error('insights error', err);
    res.status(500).json({ error: 'Failed to load product insights' });
  }
};

/* ───────────── PDF: render front-end print page ───────────── */
exports.reportPdf = async (req, res) => {
  let browser;
  let page;
  try {
    const { error, value } = idSchema.validate({
      product_id: req.params.product_id,
      variant_id: req.query.variant_id,
    });
    if (error) return res.status(400).json({ error: error.message });

    // Frontend print page base (REQUIRED): e.g. http://127.0.0.1:40001
    const uiBase = process.env.FRONTEND_PRINT_URL;
    if (!uiBase) {
      return res.status(500).json({
        error: 'Failed to render PDF',
        detail: 'FRONTEND_PRINT_URL not set',
      });
    }

    // Build print URL: /insights/print?product_id=...&variant_id=...
    const url = new URL('/insights/print', uiBase);
    url.searchParams.set('product_id', String(value.product_id));
    if (value.variant_id !== undefined) {
      url.searchParams.set('variant_id', value.variant_id === null ? 'null' : String(value.variant_id));
    }

    // Pick a Chromium binary
    const candidates = [
      process.env.CHROMIUM_PATH,
      process.env.PUPPETEER_EXECUTABLE_PATH,
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
    ].filter(Boolean);

    const execPath = candidates.find(p => {
      try { return p && fs.existsSync(p); } catch { return false; }
    });

    console.log('[reportPdf] arch=%s platform=%s chosenExec=%s',
      process.arch, process.platform, execPath || '(none)'
    );

    if (!execPath) {
      return res.status(500).json({
        error: 'Failed to render PDF',
        detail: 'Chromium binary not found. Looked in: ' + candidates.join(', ')
      });
    }

    browser = await puppeteer.launch({
      headless: true,
      executablePath: execPath,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-zygote',
        '--single-process',
      ],
    });

    page = await browser.newPage();

    // Pass through session cookies so the SPA/API can auth
    if (req.headers.cookie) {
      const target = new URL(uiBase);
      const cookieList = req.headers.cookie
        .split(';')
        .map(c => c.trim())
        .filter(Boolean)
        .map(pair => {
          const idx = pair.indexOf('=');
          const name = idx === -1 ? pair : pair.slice(0, idx);
          const value = idx === -1 ? '' : pair.slice(idx + 1);
          return { name, value, domain: target.hostname, path: '/', secure: target.protocol === 'https:' };
        });
      try { await page.setCookie(...cookieList); } catch {}
    }

    // Load the print page and wait until it declares readiness
    await page.goto(url.toString(), { waitUntil: 'networkidle0', timeout: 60000 });
    await page.waitForSelector('#print-ready', { timeout: 30000 }); // <-- add this marker in your print page when data/charts are done

    await page.emulateMediaType('screen');
    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '16mm', right: '12mm', bottom: '16mm', left: '12mm' },
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline; filename="product-report.pdf"');
    res.send(pdf);
  } catch (err) {
    console.error('reportPdf error', err?.stack || err);
    res.status(500).json({ error: 'Failed to render PDF', detail: err?.message || String(err) });
  } finally {
    try { if (page) await page.close(); } catch {}
    try { if (browser) await browser.close(); } catch {}
  }
};