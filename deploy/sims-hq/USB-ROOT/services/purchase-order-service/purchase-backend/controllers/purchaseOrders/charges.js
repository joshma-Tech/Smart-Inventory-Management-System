// controllers/purchaseOrders/charges.js
'use strict';

/**
 * Charges controller
 * ------------------
 * Handles CRUD for extra charges on a Purchase Order.
 * Routes wired in routes/purchase_order_routes.js:
 *   POST   /:id/charges              → addCharge
 *   PUT    /:id/charges/:chargeId    → updateCharge
 *   DELETE /:id/charges/:chargeId    → removeCharge
 *
 * Business rules:
 *  - Only DRAFT POs are editable (add/update/delete).
 *  - If PO.tax_regime = NON_GST → force gst_rate = 0 (no GST on charges).
 *  - On add/update: compute taxable_amount / tax_amount / total_amount using:
 *      • tax_inclusive = false → taxable = amount; tax = amount * r%; total = taxable + tax
 *      • tax_inclusive = true  → taxable = amount / (1+r%); tax = amount - taxable; total = amount
 *  - sort_order auto-increments if not provided.
 *  - After any change → trigger header totals / tax-breakup recompute (soft).
 */

const db = require('../../models');
const { UniqueConstraintError } = require('sequelize');
const {
  PurchaseOrder,
  PurchaseOrderCharge,
  sequelize,
} = db;

// OPTIONAL: totals/tax recompute helper (present if you implement controllers/purchaseOrders/tax.js)
let Tax = null;
try { Tax = require('./tax'); } catch (_) { /* optional */ }

// ---------- small helpers ----------

const toNum = (v, def = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};

const clamp = (n, min, max) => Math.min(Math.max(n, min), max);

const asBool = (v) => {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') return ['1','true','yes','on'].includes(v.toLowerCase());
  return !!v;
};

const round2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

// tiny util: sleep for ms (used to backoff on insert collisions)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Create a charge with an auto-incremented sort_order (MAX+1) and
 * retry on unique (po_id, sort_order) collisions that can happen
 * under concurrent inserts.
 * NOTE: To fully guarantee uniqueness, add a DB UNIQUE constraint on (po_id, sort_order).
 */
async function createChargeWithAutoOrder(po, payload, t, maxRetries = 5) {
  let attempt = 0;
  while (true) {
    attempt += 1;

    // compute next order only when not provided or invalid
    let sort_order = Number(payload.sort_order);
    if (!Number.isFinite(sort_order) || sort_order <= 0) {
      const row = await PurchaseOrderCharge.findOne({
        where: { po_id: po.id },
        attributes: [[sequelize.fn('MAX', sequelize.col('sort_order')), 'maxsort']],
        transaction: t,
        lock: t?.LOCK?.UPDATE, // strengthen against races
      });
      const maxsort = Number(row?.get('maxsort')) || 0;
      sort_order = maxsort + 1;
    }

    try {
      const created = await PurchaseOrderCharge.create(
        { ...payload, po_id: po.id, sort_order },
        { transaction: t }
      );
      return created;
    } catch (e) {
      const isUnique =
        e instanceof UniqueConstraintError || e?.name === 'SequelizeUniqueConstraintError';
      if (!isUnique || attempt >= maxRetries) {
        throw e;
      }
      // Backoff and retry with a fresh MAX+1
      await sleep(15 * attempt);
    }
  }
}

/**
 * Compute derived figures for a charge (taxable, tax, total)
 * amount: number >= 0
 * gst_rate: 0..100
 * tax_inclusive: boolean
 */
function computeChargeFigures({ amount, gst_rate, tax_inclusive }) {
  amount = Math.max(0, toNum(amount, 0));
  const r = clamp(toNum(gst_rate, 0), 0, 100);

  if (asBool(tax_inclusive)) {
    const taxable = r === 0 ? amount : amount / (1 + r / 100);
    const tax = amount - taxable;
    return {
      taxable_amount: round2(taxable),
      tax_amount: round2(tax),
      total_amount: round2(amount),
    };
  } else {
    const taxable = amount;
    const tax = amount * r / 100;
    return {
      taxable_amount: round2(taxable),
      tax_amount: round2(tax),
      total_amount: round2(taxable + tax),
    };
  }
}

/** Find next sort_order for a PO (max + 1). */
async function nextSortOrder(poId, t) {
  const row = await PurchaseOrderCharge.findOne({
    where: { po_id: poId },
    attributes: [[sequelize.fn('MAX', sequelize.col('sort_order')), 'maxsort']],
    transaction: t,
  });
  const maxsort = toNum(row?.get('maxsort'), 0);
  return (maxsort || 0) + 1;
}

/** Non-blocking totals/tax-breakup recompute if Tax module exists. */
async function softRecompute(poId, t) {
  if (Tax && typeof Tax.recomputeFor === 'function') {
    try { await Tax.recomputeFor(poId, t); } catch (_) {}
  }
}

// ---------- handlers ----------

/**
 * POST /:id/charges
 * Create a charge on a DRAFT purchase order.
 * Body: { label, amount, gst_rate, tax_inclusive, sort_order? }
 */
exports.addCharge = async (req, res) => {
  const poId = req.params.id;
  const body = req.body || {};

  await sequelize.transaction(async (t) => {
    // Lock PO to avoid concurrent edits clashing
    const po = await PurchaseOrder.findByPk(poId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!po) throw Object.assign(new Error('PO not found'), { status: 404 });
    if (po.status !== 'draft') {
      throw Object.assign(new Error('Only DRAFT orders can be modified'), { status: 400 });
    }

    // Validate required fields
    const label = String(body.label || '').trim();
    if (!label) throw Object.assign(new Error('label is required'), { status: 400 });

    // Normalize inputs
    const amount = clamp(toNum(body.amount, 0), 0, 1e12);
    let gst_rate = clamp(toNum(body.gst_rate, 0), 0, 100);
    const tax_inclusive = asBool(body.tax_inclusive);
    let sort_order = toNum(body.sort_order, 0);

    // If NON_GST → force zero GST
    if (po.tax_regime === 'NON_GST') gst_rate = 0;

    // Compute figures
    const figures = computeChargeFigures({ amount, gst_rate, tax_inclusive });

    const created = await createChargeWithAutoOrder(
      po,
      {
        label,
        amount,
        gst_rate,
        tax_inclusive,
        taxable_amount: figures.taxable_amount,
        tax_amount: figures.tax_amount,
        total_amount: figures.total_amount,
        sort_order, // may be provided; helper will compute if invalid
      },
      t
    );

    // Trigger recompute of header totals & tax breakup
    await softRecompute(po.id, t);

    res.status(201).json(created);
  });
};

/**
 * PUT /:id/charges/:chargeId
 * Update a specific charge on a DRAFT PO.
 * Body (any subset): { label, amount, gst_rate, tax_inclusive, sort_order }
 */
exports.updateCharge = async (req, res) => {
  const poId = req.params.id;
  const chargeId = req.params.chargeId;
  const body = req.body || {};

  await sequelize.transaction(async (t) => {
    const po = await PurchaseOrder.findByPk(poId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!po) throw Object.assign(new Error('PO not found'), { status: 404 });
    if (po.status !== 'draft') {
      throw Object.assign(new Error('Only DRAFT orders can be modified'), { status: 400 });
    }

    const charge = await PurchaseOrderCharge.findByPk(chargeId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!charge || charge.po_id !== Number(poId)) {
      throw Object.assign(new Error('Charge not found for this PO'), { status: 404 });
    }

    // Editable fields
    if (Object.prototype.hasOwnProperty.call(body, 'label')) {
      const lbl = String(body.label || '').trim();
      if (!lbl) throw Object.assign(new Error('label cannot be empty'), { status: 400 });
      charge.label = lbl;
    }

    // Gather numeric fields (use existing when not provided)
    const amount = Object.prototype.hasOwnProperty.call(body, 'amount')
      ? clamp(toNum(body.amount, 0), 0, 1e12)
      : toNum(charge.amount, 0);

    let gst_rate = Object.prototype.hasOwnProperty.call(body, 'gst_rate')
      ? clamp(toNum(body.gst_rate, 0), 0, 100)
      : toNum(charge.gst_rate, 0);

    const tax_inclusive = Object.prototype.hasOwnProperty.call(body, 'tax_inclusive')
      ? asBool(body.tax_inclusive)
      : asBool(charge.tax_inclusive);

    if (po.tax_regime === 'NON_GST') gst_rate = 0; // enforce 0 for NON_GST

    // Recompute derived figures
    const figures = computeChargeFigures({ amount, gst_rate, tax_inclusive });

    // Assign back
    charge.amount = amount;
    charge.gst_rate = gst_rate;
    charge.tax_inclusive = tax_inclusive;
    charge.taxable_amount = figures.taxable_amount;
    charge.tax_amount = figures.tax_amount;
    charge.total_amount = figures.total_amount;

    if (Object.prototype.hasOwnProperty.call(body, 'sort_order')) {
      const ord = toNum(body.sort_order, 0);
      if (Number.isFinite(ord) && ord > 0) charge.sort_order = ord;
    }

    await charge.save({ transaction: t });

    // Trigger recompute of header totals & tax breakup
    await softRecompute(po.id, t);

    res.json(charge);
  });
};

/**
 * DELETE /:id/charges/:chargeId
 * Remove a charge from a DRAFT PO.
 */
exports.removeCharge = async (req, res) => {
  const poId = req.params.id;
  const chargeId = req.params.chargeId;

  await sequelize.transaction(async (t) => {
    const po = await PurchaseOrder.findByPk(poId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!po) throw Object.assign(new Error('PO not found'), { status: 404 });
    if (po.status !== 'draft') {
      throw Object.assign(new Error('Only DRAFT orders can be modified'), { status: 400 });
    }

    const charge = await PurchaseOrderCharge.findByPk(chargeId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!charge || charge.po_id !== Number(poId)) {
      throw Object.assign(new Error('Charge not found for this PO'), { status: 404 });
    }

    await charge.destroy({ transaction: t });

    // Trigger recompute of header totals & tax breakup
    await softRecompute(po.id, t);

    res.json({ ok: true });
  });
};

/* ------------------------------------------------------------------------
Summary (this file):
- addCharge: validate DRAFT PO, normalize input, compute taxable/tax/total with
  tax_inclusive rules, auto-assign sort_order, create row, soft-recompute totals.
- updateCharge: validate DRAFT PO, update fields, recompute derived amounts,
  save, soft-recompute totals.
- removeCharge: validate DRAFT PO, delete row, soft-recompute totals.
- NON_GST regime forces gst_rate = 0 for all charges.
------------------------------------------------------------------------- */