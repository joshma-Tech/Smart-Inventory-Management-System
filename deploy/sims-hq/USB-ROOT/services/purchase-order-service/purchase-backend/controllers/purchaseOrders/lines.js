// controllers/purchaseOrders/lines.js
'use strict';

/**
 * Lines controller
 * ----------------
 * Handles CRUD for item lines that belong to a Purchase Order.
 * Routes bound in routes/purchase_order_routes.js:
 *   POST   /:id/lines            → addLine
 *   PUT    /:id/lines/:lineId    → updateLine
 *   DELETE /:id/lines/:lineId    → removeLine
 *
 * Rules:
 *  - Only DRAFT POs are editable (add/update/delete).
 *  - If tax_regime = NON_GST → force tax_pct = 0 for lines.
 *  - Compute line_subtotal / line_tax / line_total on add/update.
 *  - After any change → trigger header totals/tax-breakup recompute (soft).
 */

const { UniqueConstraintError } = require('sequelize');
const db = require('../../models');
const {
  PurchaseOrder,
  PurchaseOrderLine,
  sequelize,
} = db;

// OPTIONAL: tax recompute helper (present if you implement controllers/purchaseOrders/tax.js)
let Tax = null;
try { Tax = require('./tax'); } catch (_) { /* optional module */ }

// ---- small helpers -------------------------------------------------------

const toNum = (v, def = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};

const clamp = (n, min, max) => Math.min(Math.max(n, min), max);

const upper = (s, def = '') => (s == null ? def : String(s).toUpperCase().trim());

/**
 * Compute derived figures for a line (subtotal, tax, total)
 * Inputs are raw numbers; caller is responsible to pass normalized values.
 */
function computeLineFigures({ qty, unit_price, discount_type, discount_value, tax_pct }) {
  // per-unit discount
  let perUnitDiscount = 0;
  if (discount_type === 'PERCENT') {
    perUnitDiscount = unit_price * clamp(discount_value, 0, 100) / 100;
  } else if (discount_type === 'AMOUNT') {
    perUnitDiscount = clamp(discount_value, 0, unit_price); // can't exceed unit price
  }

  const effUnit = Math.max(0, unit_price - perUnitDiscount);
  const subtotal = qty * effUnit;

  const tax = subtotal * clamp(tax_pct, 0, 100) / 100;
  const total = subtotal + tax;

  // Round to 2 where appropriate (matches DECIMAL(14,2) in DB)
  const round2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

  return {
    line_subtotal: round2(subtotal),
    line_tax: round2(tax),
    line_total: round2(total),
  };
}

/** Find next line_no for a PO (1-based continuous increment). */
async function nextLineNo(poId, t) {
  const row = await PurchaseOrderLine.findOne({
    where: { po_id: poId },
    attributes: [[sequelize.fn('MAX', sequelize.col('line_no')), 'maxno']],
    transaction: t,
  });
  const maxno = toNum(row?.get('maxno'));
  return (maxno || 0) + 1;
}

/** Non-blocking trigger to recompute header totals and tax-breakup if Tax module exists. */
async function softRecompute(poId, t) {
  if (Tax && typeof Tax.recomputeFor === 'function') {
    try { await Tax.recomputeFor(poId, t); } catch (_) {}
  }
}

// small utility to wait between retries (helps reduce hot-loop on collisions)
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Attempt to insert a line with an auto-assigned line_no (MAX+1), retrying on
 * unique (po_id,line_no) collisions due to concurrent inserts.
 * Ensures we don't fail when two requests add a line at the same time.
 */
async function createLineWithAutoNumber(poId, data, t) {
  const MAX_TRIES = 5;
  let lastErr = null;

  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    const line_no = await nextLineNo(poId, t);
    try {
      const created = await PurchaseOrderLine.create(
        { ...data, po_id: poId, line_no },
        { transaction: t }
      );
      return created;
    } catch (err) {
      // Only retry on unique-constraint collisions
      const isUnique =
        (err instanceof UniqueConstraintError) ||
        String(err?.name || '').includes('UniqueConstraintError') ||
        String(err?.parent?.code || '').toLowerCase() === 'er_dup_entry';

      if (!isUnique) throw err;

      lastErr = err;
      // brief backoff to let the competing transaction commit
      await sleep(10 * attempt);
      // loop to retry with a fresh MAX(...)
    }
  }

  const e = new Error('Failed to allocate a unique line_no after concurrent inserts. Please retry.');
  e.status = 409;
  e.cause = lastErr;
  throw e;
}

// ---- route handlers ------------------------------------------------------

/**
 * POST /:id/lines
 * Create a line on a DRAFT purchase order.
 */
exports.addLine = async (req, res) => {
  const poId = req.params.id;
  const body = req.body || {};

  await sequelize.transaction(async (t) => {
    // Lock PO row to avoid races when multiple lines are added concurrently
    const po = await PurchaseOrder.findByPk(poId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!po) throw Object.assign(new Error('PO not found'), { status: 404 });
    if (po.status !== 'draft') {
      throw Object.assign(new Error('Only DRAFT orders can be modified'), { status: 400 });
    }

    // Validate minimal required
    const product_name = (body.product_name || '').trim();
    if (!product_name) {
      throw Object.assign(new Error('product_name is required'), { status: 400 });
    }

    // Normalize inputs
    const qty          = clamp(toNum(body.qty, 0), 0, 1e12);
    const unit_price   = clamp(toNum(body.unit_price, 0), 0, 1e12);
    let   discount_type= upper(body.discount_type || 'NONE');
    const discount_value = clamp(toNum(body.discount_value, 0), 0, 1e12);
    let   tax_pct      = clamp(toNum(body.tax_pct, 0), 0, 100);

    // If NON_GST regime → force tax 0
    if (po.tax_regime === 'NON_GST') tax_pct = 0;

    // Validate discount_type
    if (!['NONE', 'PERCENT', 'AMOUNT'].includes(discount_type)) {
      discount_type = 'NONE';
    }

    // Compute derived fields
    const figures = computeLineFigures({ qty, unit_price, discount_type, discount_value, tax_pct });

    // Build row data without line_no (auto-numbered in helper)
    const rowData = {
      product_id: body.product_id ?? null,
      variant_id: body.variant_id ?? null,
      product_sku: body.product_sku ?? null,
      product_name,
      brand_id: body.brand_id ?? null,
      hsn: body.hsn ?? null,
      tax_pct,
      color: body.color ?? null,
      image_url: body.image_url ?? null,
      description: body.description ?? null,

      sell_uom_id: body.sell_uom_id ?? null,

      qty,
      unit_price,
      discount_type,
      discount_value,

      line_subtotal: figures.line_subtotal,
      line_tax: figures.line_tax,
      line_total: figures.line_total,
    };

    // Create with retry to avoid (po_id,line_no) unique collisions
    const created = await createLineWithAutoNumber(po.id, rowData, t);

    // Trigger recompute (header totals + tax breakup)
    await softRecompute(po.id, t);

    res.status(201).json(created);
  });
};

/**
 * PUT /:id/lines/:lineId
 * Update a specific line on a DRAFT PO.
 */
exports.updateLine = async (req, res) => {
  const poId = req.params.id;
  const lineId = req.params.lineId;
  const body = req.body || {};

  await sequelize.transaction(async (t) => {
    const po = await PurchaseOrder.findByPk(poId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!po) throw Object.assign(new Error('PO not found'), { status: 404 });
    if (po.status !== 'draft') {
      throw Object.assign(new Error('Only DRAFT orders can be modified'), { status: 400 });
    }

    const line = await PurchaseOrderLine.findByPk(lineId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!line || line.po_id !== Number(poId)) {
      throw Object.assign(new Error('Line not found for this PO'), { status: 404 });
    }

    // Allow editing of snapshot & pricing inputs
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
    if (Object.prototype.hasOwnProperty.call(body, 'description')) line.description = body.description ?? null;
    if (Object.prototype.hasOwnProperty.call(body, 'sell_uom_id')) line.sell_uom_id = body.sell_uom_id ?? null;

    // Normalize pricing fields if present (else keep previous values)
    const qty          = Object.prototype.hasOwnProperty.call(body, 'qty') ? clamp(toNum(body.qty, 0), 0, 1e12) : toNum(line.qty, 0);
    const unit_price   = Object.prototype.hasOwnProperty.call(body, 'unit_price') ? clamp(toNum(body.unit_price, 0), 0, 1e12) : toNum(line.unit_price, 0);

    let discount_type  = Object.prototype.hasOwnProperty.call(body, 'discount_type') ? upper(body.discount_type) : upper(line.discount_type);
    let discount_value = Object.prototype.hasOwnProperty.call(body, 'discount_value') ? clamp(toNum(body.discount_value, 0), 0, 1e12) : toNum(line.discount_value, 0);

    let tax_pct        = Object.prototype.hasOwnProperty.call(body, 'tax_pct') ? clamp(toNum(body.tax_pct, 0), 0, 100) : toNum(line.tax_pct, 0);

    if (!['NONE', 'PERCENT', 'AMOUNT'].includes(discount_type)) discount_type = 'NONE';
    if (po.tax_regime === 'NON_GST') tax_pct = 0;

    // Recompute derived fields
    const figures = computeLineFigures({ qty, unit_price, discount_type, discount_value, tax_pct });

    // Assign back
    line.qty = qty;
    line.unit_price = unit_price;
    line.discount_type = discount_type;
    line.discount_value = discount_value;
    line.tax_pct = tax_pct;
    line.line_subtotal = figures.line_subtotal;
    line.line_tax = figures.line_tax;
    line.line_total = figures.line_total;

    await line.save({ transaction: t });

    // Trigger recompute (header totals + tax breakup)
    await softRecompute(po.id, t);

    res.json(line);
  });
};

/**
 * DELETE /:id/lines/:lineId
 * Remove a line from a DRAFT PO.
 */
exports.removeLine = async (req, res) => {
  const poId = req.params.id;
  const lineId = req.params.lineId;

  await sequelize.transaction(async (t) => {
    const po = await PurchaseOrder.findByPk(poId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!po) throw Object.assign(new Error('PO not found'), { status: 404 });
    if (po.status !== 'draft') {
      throw Object.assign(new Error('Only DRAFT orders can be modified'), { status: 400 });
    }

    const line = await PurchaseOrderLine.findByPk(lineId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!line || line.po_id !== Number(poId)) {
      throw Object.assign(new Error('Line not found for this PO'), { status: 404 });
    }

    await line.destroy({ transaction: t });

    // Trigger recompute (header totals + tax breakup)
    await softRecompute(po.id, t);

    res.json({ ok: true });
  });
};

/* ------------------------------------------------------------------------
Summary (this file):
- addLine: validate DRAFT PO, normalize inputs, compute line amounts, create line, recompute totals.
- updateLine: validate DRAFT PO, update snapshot/pricing, recompute amounts, save, recompute totals.
- removeLine: validate DRAFT PO, delete line, recompute totals.
- Safety: row-level locks + transaction to avoid races; tax_pct forced 0 for NON_GST.
- Delegates cross-line math (bill-discount proration, header totals, and tax breakup)
  to the Tax.recomputeFor(poId) helper if available.
------------------------------------------------------------------------- */