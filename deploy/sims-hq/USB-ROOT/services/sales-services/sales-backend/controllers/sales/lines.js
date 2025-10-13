// controllers/sales/lines.js
'use strict';

const { UniqueConstraintError } = require('sequelize');
const db = require('../../models');
const axios = require('axios');
const {
  sequelize,
  SalesBill,
  SalesBillLine,
} = db;

// Optional tax recompute hook
let Tax = null;
try { Tax = require('./tax'); } catch (_) { /* optional */ }

// ───────────────────────── helpers ─────────────────────────
const INVENTORY_SERVICE_URL =
  process.env.INVENTORY_SERVICE_URL ||
  process.env.INVENTORY_URL ||
  'http://inventory-backend:3340';


async function ensureSellable({ location_id, product_id, variant_id, qty }) {
  if (!product_id) return; // only validate when linked to a product
  const key = `${product_id}:${variant_id ?? 'null'}`;
  const r = await inv.get('/inventory/management/sellable', {
    params: { location_id, keys: key },
  });
  const sellable = Number(r?.data?.rows?.[key]?.sellable || 0);

  if (sellable <= 0) {
    const e = new Error('No stock in inventory or product not added in inventory');
    e.status = 400;
    throw e;
  }
  if (qty > sellable) {
    const e = new Error(`Only ${sellable} available in inventory`);
    e.status = 400;
    throw e;
  }
}


const asBool = (v) =>
  (typeof v === 'boolean' ? v
   : ['1','true','y','yes','on'].includes(String(v).toLowerCase()));

const inv = axios.create({ baseURL: INVENTORY_SERVICE_URL, timeout: 8000 });

const toNum = (v, def = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};




const clamp = (n, min, max) => Math.min(Math.max(n, min), max);
const upper = (s, def = '') => (s == null ? def : String(s).toUpperCase().trim());

function computeLineFigures({
  qty, unit_price, discount_type, discount_value, gst_rate, tax_inclusive = false
}) {
  const round2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

  // per-unit discount
  let perUnitDiscount = 0;
  if (discount_type === 'PERCENT') {
    perUnitDiscount = unit_price * clamp(discount_value, 0, 100) / 100;
  } else if (discount_type === 'AMOUNT') {
    perUnitDiscount = clamp(discount_value, 0, unit_price);
  }

  const rate    = clamp(gst_rate, 0, 100);
  const effUnit = Math.max(0, unit_price - perUnitDiscount);
  const gross   = round2(qty * effUnit); // price customer pays for this line

  if (asBool(tax_inclusive)) {
    // GST is inside the gross (MRP flow)
    const taxable = rate > 0 ? round2(gross / (1 + rate / 100)) : gross;
    const tax     = round2(gross - taxable);
    return { line_subtotal: taxable, line_tax: tax, line_total: gross };
  } else {
    // tax-exclusive flow (old behavior)
    const taxable = gross;
    const tax     = round2(taxable * rate / 100);
    const total   = round2(taxable + tax);
    return { line_subtotal: taxable, line_tax: tax, line_total: total };
  }
}

exports.listLines = async (req, res) => {
  const billId = req.params.id;
  const rows = await db.SalesBillLine.findAll({
    where: { bill_id: billId },
    order: [['line_no','ASC'], ['id','ASC']],
  });
  res.json({ data: rows });
};
async function nextLineNo(billId, t) {
  const row = await SalesBillLine.findOne({
    where: { bill_id: billId },
    attributes: [[sequelize.fn('MAX', sequelize.col('line_no')), 'maxno']],
    transaction: t,
  });
  const maxno = toNum(row?.get('maxno'));
  return (maxno || 0) + 1;
}

async function softRecompute(billId, t) {
  if (Tax && typeof Tax.recomputeFor === 'function') {
    try { await Tax.recomputeFor(billId, t); } catch (_) {}
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function createLineWithAutoNumber(billId, data, t) {
  const MAX_TRIES = 5;
  let lastErr = null;

  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    const line_no = await nextLineNo(billId, t);
    try {
      const created = await SalesBillLine.create(
        { ...data, bill_id: billId, line_no },
        { transaction: t }
      );
      return created;
    } catch (err) {
      const isUnique =
        (err instanceof UniqueConstraintError) ||
        String(err?.name || '').includes('UniqueConstraintError') ||
        String(err?.parent?.code || '').toLowerCase() === 'er_dup_entry';
      if (!isUnique) throw err;
      lastErr = err;
      await sleep(10 * attempt);
    }
  }

  const e = new Error('Failed to allocate a unique line_no after concurrent inserts. Please retry.');
  e.status = 409;
  e.cause = lastErr;
  throw e;
}

// ───────────────────────── handlers ─────────────────────────

/**
 * POST /:id/lines
 */
exports.addLine = async (req, res) => {
  const billId = req.params.id;
  const body = req.body || {};

  await sequelize.transaction(async (t) => {
    const bill = await SalesBill.findByPk(billId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!bill) throw Object.assign(new Error('Bill not found'), { status: 404 });
    if (!['quotation', 'unpaid'].includes(bill.status)) {
      throw Object.assign(new Error('Only QUOTATION or UNPAID bills can be modified'), { status: 400 });
    }

    const product_name = (body.product_name || '').trim();
    if (!product_name) {
      throw Object.assign(new Error('product_name is required'), { status: 400 });
    }

    const qty            = clamp(toNum(body.qty, 0), 0, 1e12);
    const unit_price     = clamp(toNum(body.unit_price, 0), 0, 1e12);
    let   discount_type  = upper(body.discount_type || 'NONE');
    const discount_value = clamp(toNum(body.discount_value, 0), 0, 1e12);
    let   gst_rate       = clamp(toNum(body.gst_rate, 0), 0, 100);

    if (!['NONE','PERCENT','AMOUNT'].includes(discount_type)) discount_type = 'NONE';

       const location_id = bill.location_id || Number(process.env.SALES_DEFAULT_LOCATION_ID || 0);
    if (location_id) {
      await ensureSellable({
        location_id,
        product_id: body.product_id ?? null,
        variant_id: body.variant_id ?? null,
        qty,
      });
    }

const tax_inclusive = !!body.chosen_mrp || asBool(body.tax_inclusive);
const figures = computeLineFigures({ qty, unit_price, discount_type, discount_value, gst_rate, tax_inclusive });

    const rowData = {
      product_id: body.product_id ?? null,
      variant_id: body.variant_id ?? null,
      product_sku: body.product_sku ?? null,
      product_name,
      brand_id: body.brand_id ?? null,
      hsn: body.hsn ?? null,
      gst_rate,
      color: body.color ?? null,
      image_url: body.image_url ?? null,
      extra_description: body.extra_description ?? null,
      

      sell_uom_id: body.sell_uom_id ?? null,

      qty,
      unit_price,
      discount_type,
      discount_value,
      chosen_mrp: body.chosen_mrp ?? null,

      line_subtotal: figures.line_subtotal,
      line_tax: figures.line_tax,
      line_total: figures.line_total,
    };

    const created = await createLineWithAutoNumber(bill.id, rowData, t);

    await softRecompute(bill.id, t);

    res.status(201).json(created);
  });
};

/**
 * PUT /:id/lines/:lineId
 */
exports.updateLine = async (req, res) => {
  const billId = req.params.id;
  const lineId = req.params.lineId;
  const body = req.body || {};

  await sequelize.transaction(async (t) => {
    const bill = await SalesBill.findByPk(billId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!bill) throw Object.assign(new Error('Bill not found'), { status: 404 });
    if (!['quotation', 'unpaid'].includes(bill.status)) {
      throw Object.assign(new Error('Only QUOTATION or UNPAID bills can be modified'), { status: 400 });
    }

    const line = await SalesBillLine.findByPk(lineId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!line || line.bill_id !== Number(billId)) {
      throw Object.assign(new Error('Line not found for this bill'), { status: 404 });
    }

    // snapshot + misc editable fields
    if (Object.prototype.hasOwnProperty.call(body, 'product_name')) {
      const nm = String(body.product_name || '').trim();
      if (!nm) throw Object.assign(new Error('product_name cannot be empty'), { status: 400 });
      line.product_name = nm;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'product_id')) line.product_id = body.product_id ?? null;
    if (Object.prototype.hasOwnProperty.call(body, 'variant_id')) line.variant_id = body.variant_id ?? null;
    if (Object.prototype.hasOwnProperty.call(body, 'product_sku')) line.product_sku = body.product_sku ?? null;
    if (Object.prototype.hasOwnProperty.call(body, 'brand_id')) line.brand_id = body.brand_id ?? null;
    if (Object.prototype.hasOwnProperty.call(body, 'hsn')) line.hsn = body.hsn ?? null;
    if (Object.prototype.hasOwnProperty.call(body, 'color')) line.color = body.color ?? null;
    if (Object.prototype.hasOwnProperty.call(body, 'image_url')) line.image_url = body.image_url ?? null;
    if (Object.prototype.hasOwnProperty.call(body, 'extra_description')) line.extra_description = body.extra_description ?? null;
    if (Object.prototype.hasOwnProperty.call(body, 'sell_uom_id')) line.sell_uom_id = body.sell_uom_id ?? null;
    if (Object.prototype.hasOwnProperty.call(body, 'chosen_mrp')) line.chosen_mrp = body.chosen_mrp ?? null;

    // pricing-related current values (fallback to existing)
    const qty        = Object.prototype.hasOwnProperty.call(body, 'qty') ? clamp(toNum(body.qty, 0), 0, 1e12) : toNum(line.qty, 0);
    const unit_price = Object.prototype.hasOwnProperty.call(body, 'unit_price') ? clamp(toNum(body.unit_price, 0), 0, 1e12) : toNum(line.unit_price, 0);

    let discount_type =
      Object.prototype.hasOwnProperty.call(body, 'discount_type') ? upper(body.discount_type) : upper(line.discount_type);
    let discount_value =
      Object.prototype.hasOwnProperty.call(body, 'discount_value') ? clamp(toNum(body.discount_value, 0), 0, 1e12) : toNum(line.discount_value, 0);

    let gst_rate =
      Object.prototype.hasOwnProperty.call(body, 'gst_rate') ? clamp(toNum(body.gst_rate, 0), 0, 100) : toNum(line.gst_rate, 0);

    if (!['NONE','PERCENT','AMOUNT'].includes(discount_type)) discount_type = 'NONE';


    // ✅ INVENTORY CHECK (use resolved line fields)
    const location_id = bill.location_id || Number(process.env.SALES_DEFAULT_LOCATION_ID || 0);
    if (location_id) {
      await ensureSellable({
        location_id,
        product_id: line.product_id ?? null,   // use line.* after applying body changes
        variant_id: line.variant_id ?? null,
        qty,
      });
    }



const tax_inclusive =
  asBool(body.tax_inclusive) ||
  !!(Object.prototype.hasOwnProperty.call(body, 'chosen_mrp') ? body.chosen_mrp : line.chosen_mrp);

const figures = computeLineFigures({ qty, unit_price, discount_type, discount_value, gst_rate, tax_inclusive });


    
    line.qty = qty;
    line.unit_price = unit_price;
    line.discount_type = discount_type;
    line.discount_value = discount_value;
    line.gst_rate = gst_rate;
    line.line_subtotal = figures.line_subtotal;
    line.line_tax = figures.line_tax;
    line.line_total = figures.line_total;

    

    await line.save({ transaction: t });

    await softRecompute(bill.id, t);

    res.json(line);
  });
};

/**
 * DELETE /:id/lines/:lineId
 */
exports.removeLine = async (req, res) => {
  const billId = req.params.id;
  const lineId = req.params.lineId;

  await sequelize.transaction(async (t) => {
    const bill = await SalesBill.findByPk(billId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!bill) throw Object.assign(new Error('Bill not found'), { status: 404 });
    if (!['quotation', 'unpaid'].includes(bill.status)) {
      throw Object.assign(new Error('Only QUOTATION or UNPAID bills can be modified'), { status: 400 });
    }

    const line = await SalesBillLine.findByPk(lineId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!line || line.bill_id !== Number(billId)) {
      throw Object.assign(new Error('Line not found for this bill'), { status: 404 });
    }

    await line.destroy({ transaction: t });

    await softRecompute(bill.id, t);

    res.json({ ok: true });
  });
};