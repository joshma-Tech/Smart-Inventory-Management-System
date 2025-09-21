'use strict';
const { toNum, clamp } = require('./utils');
const { Op } = require('sequelize');
const db = require('../../models');
const {
  sequelize,
  GrnHeader,
  GrnLine,
  ReceivingPoint,
  PurchaseOrder,
  PurchaseOrderLine,
} = db;

const EDIT_WINDOW_HOURS = Number(process.env.GRN_EDIT_WINDOW_HOURS || 24);
const now = () => new Date();

function withinEditWindow(header) {
  if (!header) return false;
  if (header.status !== 'In-Progress') return false;
  const started = header.started_at ? new Date(header.started_at).getTime() : 0;
  const diffHrs = (Date.now() - started) / (1000 * 60 * 60);
  return diffHrs <= EDIT_WINDOW_HOURS;
}

const nz = (v) => (Number.isFinite(+v) ? +v : 0);
const asBool = (v) => (typeof v === 'boolean' ? v : (typeof v === 'string' ? ['1','true','yes','on'].includes(v.toLowerCase()) : !!v));
const cleanStr = (s) => String(s || '').trim();
const toPctOrNull = (v) => {
  if (v === '' || v === null || v === undefined) return null;
  const n = clamp(toNum(v, 0), 0, 100);
  return Number.isFinite(n) ? Number(n.toFixed(2)) : null;
};

// id or name → receiving_points.id (find-or-create)
async function ensureReceivingPoint(org_id, nameOrId, t) {
  if (!nameOrId) return null;
  const maybeId = Number(nameOrId);
  if (Number.isFinite(maybeId)) {
    const row = await ReceivingPoint.findByPk(maybeId, { transaction: t });
    return row ? row.id : null;
  }
  const name = cleanStr(nameOrId);
  if (!name) return null;
  const [row] = await ReceivingPoint.findOrCreate({
    where: { org_id: org_id || null, name },
    defaults: { org_id: org_id || null, name, is_active: 1 },
    transaction: t,
  });
  return row.id;
}

async function loadEditableHeader(grnId, t) {
  const header = await GrnHeader.findByPk(grnId, { transaction: t, lock: t.LOCK.UPDATE });
  if (!header) { const e = new Error('GRN not found'); e.status = 404; throw e; }
  if (!withinEditWindow(header)) {
    const e = new Error('GRN lines can be edited only within 24h and while In-Progress');
    e.status = 400; throw e;
  }
  return header;
}

/** GET /grn/:id/lines */
exports.listForGrn = async (req, res) => {
  const grnId = req.params.id;
  const lines = await GrnLine.findAll({
    where: { grn_id: grnId },
    include: [
      { model: ReceivingPoint, as: 'receiving_area' },
      { model: PurchaseOrderLine, as: 'po_line' },
    ],
    order: [['id', 'ASC']],
  });
  res.json({ data: lines });
};

/** POST /grn/:id/lines */
exports.addLine = async (req, res) => {
  const grnId = req.params.id;
  const body = req.body || {};
  const orgId = req.user?.org_id || null;

  await sequelize.transaction(async (t) => {
    const header = await loadEditableHeader(grnId, t);

const po_line_id = body.po_line_id ? Number(body.po_line_id) : null;
    let   item_id    = body.item_id ? Number(body.item_id) : null;
    if (!po_line_id && !item_id) {
      const e = new Error('Provide either po_line_id or item_id');
      e.status = 400; throw e;
    }

    // Optional snapshot from PO
    let po_qty = null;
     if (po_line_id) {
      const poLine = await PurchaseOrderLine.findByPk(po_line_id, { transaction: t });
      if (poLine) {
        po_qty = toNum(poLine.qty, null);
        // derive product/variant as the item for this GRN line
        if (!item_id) item_id = poLine.variant_id ?? poLine.product_id ?? null;
      }
    }
    // must have a concrete item_id by now
    if (!item_id) { const e = new Error('Cannot determine item_id'); e.status = 400; throw e; }
    if (body.po_qty != null) po_qty = toNum(body.po_qty, po_qty ?? 0);

    // Quantities
    const received_qty = clamp(toNum(body.received_qty, 0), 0, 1e12);
    let   accepted_qty = clamp(toNum(body.accepted_qty, 0), 0, received_qty);
    let   rejected_qty = clamp(toNum(body.rejected_qty, received_qty - accepted_qty), 0, 1e12);
    if (Number((accepted_qty + rejected_qty).toFixed(3)) !== Number(received_qty.toFixed(3))) {
      rejected_qty = Number((received_qty - accepted_qty).toFixed(3));
      if (rejected_qty < 0) { const e = new Error('accepted_qty cannot exceed received_qty'); e.status = 400; throw e; }
    }

    const receiving_area_id = await ensureReceivingPoint(orgId, body.receiving_area, t);

    const row = await GrnLine.create({
      org_id: orgId,
      grn_id: header.id,
      po_line_id,
  item_id,

      invoice_item_name: cleanStr(body.invoice_item_name) || null,

      hsn_ok:   asBool(body.hsn_ok) ? 1 : 0,
      gst_ok:   asBool(body.gst_ok) ? 1 : 0,
      price_ok: asBool(body.price_ok) ? 1 : 0,

      // NEW: structured invoice overrides
      invoice_hsn_code: cleanStr(body.invoice_hsn_code) || null,
      invoice_gst_pct:  toPctOrNull(body.invoice_gst_pct),

      po_qty: po_qty != null ? toNum(po_qty, 0) : null,

      received_qty,
      accepted_qty,
      rejected_qty,

      reject_reason: cleanStr(body.reject_reason) || null,
      invoice_unit_price: body.invoice_unit_price != null ? toNum(body.invoice_unit_price, 0) : null,

      quality_score: body.quality_score != null ? clamp(toNum(body.quality_score, 0), 0, 10) : null,

      receiving_area_id,
      photos: Array.isArray(body.photos) ? body.photos : null,
      line_notes: cleanStr(body.line_notes) || null,

      created_at: now(),
      updated_at: now(),
    }, { transaction: t });

    res.status(201).json(row);
  });
};

/** PUT /grn/:id/lines/:lineId */
exports.updateLine = async (req, res) => {
  const grnId = req.params.id;
  const lineId = req.params.lineId;
  const body = req.body || {};
  const orgId = req.user?.org_id || null;

  await sequelize.transaction(async (t) => {
    await loadEditableHeader(grnId, t);

    const line = await GrnLine.findByPk(lineId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!line || line.grn_id !== Number(grnId)) {
      const e = new Error('GRN line not found for this GRN');
      e.status = 404; throw e;
    }

    // Flags
    if (Object.prototype.hasOwnProperty.call(body, 'hsn_ok')) {
      line.hsn_ok = asBool(body.hsn_ok) ? 1 : 0;
      // optional: clear override when OK toggled back on
      // if (line.hsn_ok) line.invoice_hsn_code = null;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'gst_ok')) {
      line.gst_ok = asBool(body.gst_ok) ? 1 : 0;
      // if (line.gst_ok) line.invoice_gst_pct = null;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'price_ok')) {
      line.price_ok = asBool(body.price_ok) ? 1 : 0;
    }

    // NEW overrides
    if (Object.prototype.hasOwnProperty.call(body, 'invoice_hsn_code')) {
      line.invoice_hsn_code = cleanStr(body.invoice_hsn_code) || null;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'invoice_gst_pct')) {
      line.invoice_gst_pct = toPctOrNull(body.invoice_gst_pct);
    }

    // Other editable fields
    if (Object.prototype.hasOwnProperty.call(body, 'invoice_item_name')) {
      line.invoice_item_name = cleanStr(body.invoice_item_name) || null;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'invoice_unit_price')) {
      line.invoice_unit_price = body.invoice_unit_price != null ? toNum(body.invoice_unit_price, 0) : null;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'po_qty')) {
      line.po_qty = body.po_qty != null ? toNum(body.po_qty, 0) : null;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'quality_score')) {
      line.quality_score = body.quality_score != null ? clamp(toNum(body.quality_score, 0), 0, 10) : null;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'receiving_area')) {
      line.receiving_area_id = await ensureReceivingPoint(orgId, body.receiving_area, t);
    }
    if (Object.prototype.hasOwnProperty.call(body, 'photos') && Array.isArray(body.photos)) {
      line.photos = body.photos;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'line_notes')) {
      line.line_notes = cleanStr(body.line_notes) || null;
    }

    // Quantities
    const hasRec = Object.prototype.hasOwnProperty.call(body, 'received_qty');
    const hasAcc = Object.prototype.hasOwnProperty.call(body, 'accepted_qty');
    const hasRej = Object.prototype.hasOwnProperty.call(body, 'rejected_qty');

    let received_qty = hasRec ? clamp(toNum(body.received_qty, 0), 0, 1e12) : nz(line.received_qty);
    let accepted_qty = hasAcc ? clamp(toNum(body.accepted_qty, 0), 0, received_qty) : nz(line.accepted_qty);
    let rejected_qty = hasRej ? clamp(toNum(body.rejected_qty, received_qty - accepted_qty), 0, 1e12) : nz(line.rejected_qty);

    if (hasRec || hasAcc || hasRej) {
      if (Number((accepted_qty + rejected_qty).toFixed(3)) !== Number(received_qty.toFixed(3))) {
        rejected_qty = Number((received_qty - accepted_qty).toFixed(3));
      }
      if (accepted_qty > received_qty) { const e = new Error('accepted_qty cannot exceed received_qty'); e.status = 400; throw e; }
      if (received_qty < 0 || accepted_qty < 0 || rejected_qty < 0) { const e = new Error('Quantities cannot be negative'); e.status = 400; throw e; }
      line.received_qty = received_qty;
      line.accepted_qty = accepted_qty;
      line.rejected_qty = rejected_qty;
    }

    if (Object.prototype.hasOwnProperty.call(body, 'reject_reason')) {
      line.reject_reason = cleanStr(body.reject_reason) || null;
    }


   // allow setting item_id, and backfill from PO line if still missing
    if (Object.prototype.hasOwnProperty.call(body, 'item_id')) {
      line.item_id = body.item_id ? Number(body.item_id) : null;
    }
    if (!line.item_id && line.po_line_id) {
      const pol = await PurchaseOrderLine.findByPk(line.po_line_id, { transaction: t });
      if (pol) line.item_id = pol.variant_id ?? pol.product_id ?? line.item_id;
    }




    line.updated_at = now();
    await line.save({ transaction: t });
    res.json(line);
  });
};

/** DELETE /grn/:id/lines/:lineId */
exports.removeLine = async (req, res) => {
  const grnId = req.params.id;
  const lineId = req.params.lineId;

  await sequelize.transaction(async (t) => {
    await loadEditableHeader(grnId, t);
    const line = await GrnLine.findByPk(lineId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!line || line.grn_id !== Number(grnId)) {
      const e = new Error('GRN line not found for this GRN');
      e.status = 404; throw e;
    }
    await line.destroy({ transaction: t });
    res.json({ ok: true });
  });
};