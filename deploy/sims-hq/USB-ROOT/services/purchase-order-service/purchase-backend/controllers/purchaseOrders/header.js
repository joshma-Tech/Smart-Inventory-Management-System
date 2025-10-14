// controllers/purchaseOrders/header.js
// -----------------------------------------------------------------------------
// Purpose
// -------
// This controller handles *header-level* CRUD for Purchase Orders and a few
// workflow actions that impact the header:
//   • list         → GET /api/purchase-orders
//   • getOne       → GET /api/purchase-orders/:id
//   • exportList   → GET /api/purchase-orders/export
//   • exportOne    → GET /api/purchase-orders/:id/export
//   • create       → POST /api/purchase-orders
//   • update       → PUT  /api/purchase-orders/:id
//   • confirm      → POST /api/purchase-orders/:id/confirm
//   • cancel       → POST /api/purchase-orders/:id/cancel
//   • remove       → DELETE /api/purchase-orders/:id
//
// It *does not* create/edit lines/charges/attachments directly (those live in
// their own controllers), but it triggers the tax/total recomputation hook so
// header numbers stay consistent.
// -----------------------------------------------------------------------------
'use strict';

const { Op } = require('sequelize');
const db = require('../../models');
const {
  PurchaseOrder,
  PurchaseOrderLine,
  PurchaseOrderCharge,
  PurchaseOrderAttachment,
  PurchaseOrderTaxBreakup,
  sequelize,
} = db;

// OPTIONAL: wire to tax recompute controller if available.
// If the file doesn't exist yet, we fail quietly and header ops still work.
let Tax = null;
try { Tax = require('./tax'); } catch (_) { /* optional */ }

// ---------- helpers -----------------------------------------------------------
// Return a Date for now (kept as fn so it can be mocked in tests)
const now = () => new Date();

/**
 * Normalize incoming regime choice to 'GST' | 'NON_GST'.
 * We accept multiple hints from body/query to let UI send either:
 *  - tax_regime: 'GST' | 'NON_GST'
 *  - regime: 'GST' | 'NON_GST'
 *  - is_local_purchase: true  → NON_GST
 *  - query ?local=1           → NON_GST
 * Default is 'GST'.
 */
function normalizeRegime(body = {}, query = {}) {
  const v =
    body.tax_regime ||
    body.regime ||
    query.tax_regime ||
    query.regime ||
    (body.is_local_purchase ? 'NON_GST' : null) ||
    (query.local === '1' ? 'NON_GST' : null);

  return (v && String(v).toUpperCase() === 'NON_GST') ? 'NON_GST' : 'GST';
}

/**
 * Guard: Don't allow switching GST ↔ NON_GST after lines/charges exist, because
 * the CGST/SGST/IGST split + numbering rules depend on the regime.
 */
async function ensureRegimeSwitchSafe(poId, nextRegime, t) {
  const [lineCount, chargeCount] = await Promise.all([
    PurchaseOrderLine.count({ where: { po_id: poId }, transaction: t }),
    PurchaseOrderCharge.count({ where: { po_id: poId }, transaction: t }),
  ]);
  if ((lineCount + chargeCount) > 0) {
    const msg = 'Cannot switch tax_regime after adding lines/charges. Remove them first.';
    const err = new Error(msg);
    err.status = 400;
    throw err;
  }
}

// Temporary numbering functions (replace with a sequence/series service later)
function seriesForGST() {
  return `PO-${Date.now()}`;
}
function seriesForNonGST() {
  return `LP-${Date.now()}`;
}

/**
 * Best-effort recompute: if Tax controller exists, call its recomputeFor(poId).
 * We intentionally swallow errors so header operations are not blocked while
 * the tax module is still under development.
 */
async function softRecompute(poId, t) {
  if (Tax && typeof Tax.recomputeFor === 'function') {
    try { await Tax.recomputeFor(poId, t); } catch (_) {}
  }
}

// ---------- handlers ----------------------------------------------------------

/**
 * GET /api/purchase-orders
 * List POs with basic filters (status, tax_regime, supplier_id, date range),
 * paginated via ?page & ?size.
 */
exports.list = async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const size = Math.min(100, Math.max(1, parseInt(req.query.size || '20', 10)));
  const where = {};

  if (req.query.status) where.status = req.query.status;
  if (req.query.tax_regime) where.tax_regime = String(req.query.tax_regime).toUpperCase();
  if (req.query.supplier_id) where.supplier_id = req.query.supplier_id;

  // optional date range on po_date
  if (req.query.from || req.query.to) {
    where.po_date = {};
    if (req.query.from) where.po_date[Op.gte] = req.query.from;
    if (req.query.to) where.po_date[Op.lte] = req.query.to;
  }

  const { count, rows } = await PurchaseOrder.findAndCountAll({
    where,
    order: [['created_at', 'DESC']],
    offset: (page - 1) * size,
    limit: size,
  });

  res.json({ page, size, total: count, data: rows });
};

/**
 * GET /api/purchase-orders/:id
 * Return a single PO. Use ?include=lines,charges,attachments,tax to pull
 * nested rows on demand (avoids heavy responses by default).
 */
// controllers/purchaseOrders/header.js

exports.getOne = async (req, res) => {
  const id = req.params.id;

  // parse ?include=lines,charges,attachments,tax
  const inc = String(req.query.include || '')
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);

  // always fetch header first
  const po = await PurchaseOrder.findByPk(id);
  if (!po) return res.status(404).json({ message: 'PO not found' });

  // pull children only when requested (keeps default response light)
  const [lines, charges, attachments, tax_breakup] = await Promise.all([
    inc.includes('lines')
      ? PurchaseOrderLine.findAll({
          where: { po_id: id },
          order: [['line_no', 'ASC']],
        })
      : null,
    inc.includes('charges')
      ? PurchaseOrderCharge.findAll({
          where: { po_id: id },
          order: [['sort_order', 'ASC']],
        })
      : null,
    inc.includes('attachments')
      ? PurchaseOrderAttachment.findAll({
          where: { po_id: id },
          order: [['id', 'ASC']],
        })
      : null,
    (inc.includes('tax') || inc.includes('tax_breakup'))
      ? PurchaseOrderTaxBreakup.findAll({
          where: { po_id: id },
          order: [['rate', 'ASC'], ['component', 'ASC']],
        })
      : null,
  ]);

  // normalize to { data: payload } so the frontend can do (res.data || res)
  const payload = po.toJSON();
  if (lines)       payload.lines = lines;
  if (charges)     payload.charges = charges;
  if (attachments) payload.attachments = attachments;
  if (tax_breakup) payload.tax_breakup = tax_breakup;

  res.json({ data: payload });
};

/**
 * GET /api/purchase-orders/export
 * Simple list export (JSON for now). Replace with CSV/PDF later.
 */
exports.exportList = async (_req, res) => {
  const rows = await PurchaseOrder.findAll({ order: [['created_at', 'DESC']] });
  res.json({ data: rows });
};

/**
 * GET /api/purchase-orders/:id/export
 * Export one PO with nested rows (JSON for now). Suitable for a PDF job later.
 */
exports.exportOne = async (req, res) => {
  const po = await PurchaseOrder.findByPk(req.params.id, {
    include: [
      { model: PurchaseOrderLine, as: 'lines' },
      { model: PurchaseOrderCharge, as: 'charges' },
      { model: PurchaseOrderAttachment, as: 'attachments' },
      { model: PurchaseOrderTaxBreakup, as: 'tax_breakup' },
    ],
  });
  if (!po) return res.status(404).json({ message: 'PO not found' });
  res.json({ data: po });
};

/**
 * POST /api/purchase-orders
 * Create a DRAFT PO. UI decides regime via button/payload. Header totals start
 * at 0; child controllers + Tax service will compute on demand.
 */
exports.create = async (req, res) => {
  const regime = normalizeRegime(req.body, req.query); // button decides GST vs NON_GST
  const userId = req.user?.id || 0;

  const payload = {
    tax_regime: regime,
    status: 'draft',
    po_date: req.body.po_date || null,
    required_by_date: req.body.required_by_date || null,
    valid_till: req.body.valid_till || null,

    // supplier snapshot at PO time
    supplier_id: req.body.supplier_id,
    supplier_name: req.body.supplier_name || null,
    supplier_tax_id: req.body.supplier_tax_id || null,
    supplier_contact_first_name: req.body.supplier_contact_first_name || null,
    supplier_contact_last_name: req.body.supplier_contact_last_name || null,
    supplier_email: req.body.supplier_email || null,
    supplier_phone: req.body.supplier_phone || null,

    // ship-from snapshot
    ship_from_street: req.body.ship_from_street || null,
    ship_from_city: req.body.ship_from_city || null,
    ship_from_state: req.body.ship_from_state || null,
    ship_from_postal_code: req.body.ship_from_postal_code || null,
    ship_from_country: req.body.ship_from_country || null,

    // ship-to snapshot
    ship_to_street: req.body.ship_to_street || null,
    ship_to_city: req.body.ship_to_city || null,
    ship_to_state: req.body.ship_to_state || null,
    ship_to_postal_code: req.body.ship_to_postal_code || null,
    ship_to_country: req.body.ship_to_country || null,

    // discount setup (bill-level)
    bill_discount_scope: req.body.bill_discount_scope || null,
    bill_discount_type: req.body.bill_discount_type || 'NONE',
    bill_discount_value: req.body.bill_discount_value ?? 0,
    bill_discount_amount: req.body.bill_discount_amount ?? 0,

    auto_round_off: !!req.body.auto_round_off,
    round_off: req.body.round_off ?? 0,

    // totals start at zero; server will recompute later
    items_subtotal: 0,
    items_tax: 0,
    charges_subtotal: 0,
    charges_tax: 0,
    taxable_total: 0,
    tax_total: 0,
    total_before_round: 0,
    grand_total: 0,

    qc_mode: 'none',
    created_by_user_id: userId,
    updated_by_user_id: userId,
  };

  if (!payload.supplier_id) {
    return res.status(400).json({ message: 'supplier_id is required' });
  }

  const po = await PurchaseOrder.create(payload);
  res.status(201).json(po);
};

/**
 * PUT /api/purchase-orders/:id
 * Edit header fields for a DRAFT order. Allows switching regime only when
 * there are no lines/charges (safety). Clears numbers that are regime-specific
 * and wipes the tax breakup when regime changes.
 */
exports.update = async (req, res) => {
  const id = req.params.id;
  const userId = req.user?.id || 0;

  await sequelize.transaction(async (t) => {
    const po = await PurchaseOrder.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!po) throw Object.assign(new Error('PO not found'), { status: 404 });
    if (po.status !== 'draft') {
      throw Object.assign(new Error('Only DRAFT orders can be updated'), { status: 400 });
    }

    // handle regime switch safely
    const nextRegime = req.body.tax_regime ? String(req.body.tax_regime).toUpperCase() : po.tax_regime;
    if (nextRegime !== po.tax_regime) {
      await ensureRegimeSwitchSafe(po.id, nextRegime, t);
      po.tax_regime = nextRegime;
      // clear regime-specific numbers
      po.po_number_code = null;
      po.local_purchase_po_number = null;
      // wipe tax breakup since regime impacts CGST/SGST/IGST split
      await PurchaseOrderTaxBreakup.destroy({ where: { po_id: po.id }, transaction: t });
    }

    // copy editable fields (only a subset for brevity)
    const fields = [
      'po_date','required_by_date','valid_till',
      'supplier_id','supplier_name','supplier_tax_id',
      'supplier_contact_first_name','supplier_contact_last_name','supplier_email','supplier_phone',
      'ship_from_street','ship_from_city','ship_from_state','ship_from_postal_code','ship_from_country',
      'ship_to_street','ship_to_city','ship_to_state','ship_to_postal_code','ship_to_country',
      'bill_discount_scope','bill_discount_type','bill_discount_value','bill_discount_amount',
      'auto_round_off','round_off',
    ];
    for (const f of fields) {
      if (Object.prototype.hasOwnProperty.call(req.body, f)) {
        po[f] = req.body[f];
      }
    }

    po.updated_by_user_id = userId;
    await po.save({ transaction: t });

    // trigger recompute (non-blocking if Tax service present)
    await softRecompute(po.id, t);

    res.json(po);
  });
};

/**
 * POST /api/purchase-orders/:id/confirm
 * Locks the order: generates the correct number based on regime, enforces that
 * exactly one of (po_number_code | local_purchase_po_number) is set, marks the
 * order confirmed, and timestamps it. Requires at least one line.
 */
exports.confirm = async (req, res) => {
  const userId = req.user?.id || 0;

  await sequelize.transaction(async (t) => {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!po) throw Object.assign(new Error('PO not found'), { status: 404 });
    if (po.status !== 'draft') {
      throw Object.assign(new Error('Only DRAFT orders can be confirmed'), { status: 400 });
    }

    const [lineCount] = await Promise.all([
      PurchaseOrderLine.count({ where: { po_id: po.id }, transaction: t }),
    ]);
    if (lineCount === 0) {
      throw Object.assign(new Error('Add at least one line before confirm'), { status: 400 });
    }

    // recompute before locking totals (if tax module is present)
    await softRecompute(po.id, t);

    // numbering per regime (mutually exclusive fields)
    if (po.tax_regime === 'GST') {
      po.po_number_code = po.po_number_code || seriesForGST();
      po.local_purchase_po_number = null;
    } else {
      po.local_purchase_po_number = po.local_purchase_po_number || seriesForNonGST();
      po.po_number_code = null;
    }

    po.status = 'confirmed';
    po.approved_by = userId;
    po.confirmed_at = now();
    await po.save({ transaction: t });

    res.json(po);
  });
};

/**
 * POST /api/purchase-orders/:id/cancel
 * Cancels a DRAFT or CONFIRMED order and timestamps who/when.
 */
exports.cancel = async (req, res) => {
  const userId = req.user?.id || 0;

  await sequelize.transaction(async (t) => {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!po) throw Object.assign(new Error('PO not found'), { status: 404 });
    if (po.status === 'cancelled') return res.json(po);

    if (!['draft', 'confirmed'].includes(po.status)) {
      throw Object.assign(new Error('Only DRAFT or CONFIRMED can be cancelled'), { status: 400 });
    }

    po.status = 'cancelled';
    po.cancelled_by = userId;
    po.cancelled_at = now();
    await po.save({ transaction: t });

    res.json(po);
  });
};

/**
 * DELETE /api/purchase-orders/:id
 * Deletes a DRAFT order. We manually cascade child rows (lines/charges/
 * attachments/tax_breakup) to keep DB tidy since not all FKs have CASCADE.
 */
exports.remove = async (req, res) => {
  await sequelize.transaction(async (t) => {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!po) throw Object.assign(new Error('PO not found'), { status: 404 });
    if (po.status !== 'draft') {
      throw Object.assign(new Error('Only DRAFT orders can be deleted'), { status: 400 });
    }

    await PurchaseOrderLine.destroy({ where: { po_id: po.id }, transaction: t });
    await PurchaseOrderCharge.destroy({ where: { po_id: po.id }, transaction: t });
    await PurchaseOrderAttachment.destroy({ where: { po_id: po.id }, transaction: t });
    await PurchaseOrderTaxBreakup.destroy({ where: { po_id: po.id }, transaction: t });
    await po.destroy({ transaction: t });

    res.json({ ok: true });
  });
};
// ───────────────────────── METRICS / SERIES (CONFIRMED POs) ─────────────────────────
const { fn, col, literal } = require('sequelize'); // no Op here
function startOfDay(d = new Date()) { const x = new Date(d); x.setHours(0,0,0,0); return x; }
function endOfDay(d = new Date())   { const x = new Date(d); x.setHours(23,59,59,999); return x; }
function startOfMonth(d = new Date()){ return new Date(d.getFullYear(), d.getMonth(), 1); }
function startOfNextMonth(d=new Date()){ return new Date(d.getFullYear(), d.getMonth()+1, 1); }
const pad = (n) => String(n).padStart(2, '0');

/**
 * GET /api/purchase-orders/metrics/confirmed
 * - today_count:   confirmed today (by confirmed_at)
 * - month_count:   confirmed in current month (by confirmed_at)
 * - upcoming_7d:   POs scheduled in next 7 days (by required_by_date) OR (if null) by DATE(confirmed_at)
 */
exports.metricsConfirmed = async (_req, res) => {
  try {
    const now = new Date();

    // today / month by confirmed_at
    const t0 = startOfDay(now), t1 = endOfDay(now);
    const m0 = startOfMonth(now), m1 = startOfNextMonth(now);

    const baseConfirmed = { status: 'confirmed' };

    const [today_count, month_count] = await Promise.all([
      PurchaseOrder.count({ where: { ...baseConfirmed, confirmed_at: { [Op.between]: [t0, t1] } } }),
      PurchaseOrder.count({ where: { ...baseConfirmed, confirmed_at: { [Op.gte]: m0, [Op.lt]: m1 } } }),
    ]);

    // upcoming 7 days window (DATEONLY on required_by_date; fallback to DATE(confirmed_at))
    const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()); // local midnight
    const d7 = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
    const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;

    const upcomingWhere = {
      status: 'confirmed',
      [Op.or]: [
        { required_by_date: { [Op.between]: [iso(d0), iso(d7)] } },
        {
          [Op.and]: [
            { required_by_date: null },
            // DATE(confirmed_at) between d0..d7
            literal(`DATE(confirmed_at) BETWEEN '${iso(d0)}' AND '${iso(d7)}'`),
          ],
        },
      ],
    };
    const upcoming_7d = await PurchaseOrder.count({ where: upcomingWhere });

    res.json({ ok: true, today_count, month_count, upcoming_7d });
  } catch (e) {
    console.error('purchase.metricsConfirmed error:', e);
    res.status(500).json({ ok: false, message: 'Internal server error' });
  }
};

/**
 * GET /api/purchase-orders/series/confirmed
 * Returns per-day counts for current month (confirmed_at), shaped for charts.
 * { month: { labels:["01","02",...], values:[3,5,...] } }
 */
exports.seriesConfirmed = async (_req, res) => {
  try {
    const now = new Date();
    const m0 = startOfMonth(now), m1 = startOfNextMonth(now);

    // group by DATE(confirmed_at)
    const rows = await PurchaseOrder.findAll({
      attributes: [
        [fn('DATE', col('confirmed_at')), 'd'],
        [fn('COUNT', literal('*')), 'c'],
      ],
      where: { status: 'confirmed', confirmed_at: { [Op.gte]: m0, [Op.lt]: m1 } },
      group: [fn('DATE', col('confirmed_at'))],
      order: [[fn('DATE', col('confirmed_at')), 'ASC']],
      raw: true,
    });

    const byDay = new Map(rows.map(r => [String(r.d), Number(r.c) || 0]));

    const daysInMonth = new Date(now.getFullYear(), now.getMonth()+1, 0).getDate();
    const labels = Array.from({ length: daysInMonth }, (_, i) => pad(i+1));
    const yyyy = now.getFullYear(), mm = pad(now.getMonth()+1);
    const values = labels.map(dd => byDay.get(`${yyyy}-${mm}-${dd}`) || 0);

    res.json({ ok: true, month: { labels, values } });
  } catch (e) {
    console.error('purchase.seriesConfirmed error:', e);
    res.status(500).json({ ok: false, message: 'Internal server error' });
  }
};



// -----------------------------------------------------------------------------
// File responsibilities (TL;DR)
// -----------------------------------------------------------------------------
// • Owns header-level CRUD and workflow (confirm/cancel/delete) for POs.
// • Decides/normalizes tax_regime from UI intent (GST vs NON_GST).
// • Enforces regime-switch safety (no switch once lines/charges exist).
// • Assigns the correct number at confirm time (po_number_code vs local_purchase_po_number).
// • Triggers best-effort recompute hook (Tax.recomputeFor) so totals/tax breakup
//   stay in sync with header edits and regime rules.
// • Does NOT compute line math itself (lines/charges controllers + tax module do).
// -----------------------------------------------------------------------------