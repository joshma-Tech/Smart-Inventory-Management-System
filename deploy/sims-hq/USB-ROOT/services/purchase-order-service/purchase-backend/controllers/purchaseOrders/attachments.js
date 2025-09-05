// controllers/purchaseOrders/attachments.js
'use strict';

/**
 * Purpose:
 * - Manage non-financial info for a PO: notes, T&C, logistics (transporter/LR/vehicle/e-way), and file URLs.
 * - Does NOT affect totals/taxes. No recompute needed.
 * - Allowed when PO is in 'draft' or 'confirmed'. Block if 'cancelled' or 'expired'.
 */

const db = require('../../models');
const {
  PurchaseOrder,
  PurchaseOrderAttachment,
  sequelize,
} = db;

const NOW = () => new Date();

/** Guard: only allow in draft or confirmed */
function ensureEditableStatus(po) {
  if (!po) {
    const e = new Error('PO not found');
    e.status = 404;
    throw e;
  }
  if (!['draft', 'confirmed'].includes(po.status)) {
    const e = new Error('Attachments allowed only for DRAFT or CONFIRMED orders');
    e.status = 400;
    throw e;
  }
}

/** Pick only allowed fields from req.body */
function pickAttachmentPayload(body = {}) {
  return {
    note: body.note ?? null,
    terms_and_conditions: body.terms_and_conditions ?? null,
    transporter_name: body.transporter_name ?? null,
    lr_number: body.lr_number ?? null,
    vehicle_number: body.vehicle_number ?? null,
    eway_bill_no: body.eway_bill_no ?? null,
    attachment_url: body.attachment_url ?? null, // image/pdf URL
  };
}

/**
 * POST /:id/attachments
 * Create an attachment row for the given PO.
 */
exports.addAttachment = async (req, res) => {
  const poId = req.params.id;
  const userId = req.user?.id || 0;

  await sequelize.transaction(async (t) => {
    const po = await PurchaseOrder.findByPk(poId, { transaction: t, lock: t.LOCK.UPDATE });
    ensureEditableStatus(po);

    const payload = pickAttachmentPayload(req.body);
    const row = await PurchaseOrderAttachment.create(
      { po_id: po.id, ...payload },
      { transaction: t }
    );

    // Touch header's updater for audit
    po.updated_by_user_id = userId;
    po.updated_at = NOW();
    await po.save({ transaction: t });

    res.status(201).json(row);
  });
};

/**
 * PUT /:id/attachments/:attId
 * Update an attachment row (must belong to the same PO).
 */
exports.updateAttachment = async (req, res) => {
  const poId = req.params.id;
  const attId = req.params.attId;
  const userId = req.user?.id || 0;

  await sequelize.transaction(async (t) => {
    const po = await PurchaseOrder.findByPk(poId, { transaction: t, lock: t.LOCK.UPDATE });
    ensureEditableStatus(po);

    const row = await PurchaseOrderAttachment.findOne({
      where: { id: attId, po_id: po.id },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!row) {
      const e = new Error('Attachment not found');
      e.status = 404;
      throw e;
    }

    const patch = pickAttachmentPayload(req.body);
    Object.assign(row, patch);
    await row.save({ transaction: t });

    // Touch header's updater for audit
    po.updated_by_user_id = userId;
    po.updated_at = NOW();
    await po.save({ transaction: t });

    res.json(row);
  });
};

/**
 * DELETE /:id/attachments/:attId
 * Remove an attachment row (must belong to the same PO).
 */
exports.removeAttachment = async (req, res) => {
  const poId = req.params.id;
  const attId = req.params.attId;
  const userId = req.user?.id || 0;

  await sequelize.transaction(async (t) => {
    const po = await PurchaseOrder.findByPk(poId, { transaction: t, lock: t.LOCK.UPDATE });
    ensureEditableStatus(po);

    const row = await PurchaseOrderAttachment.findOne({
      where: { id: attId, po_id: po.id },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!row) {
      const e = new Error('Attachment not found');
      e.status = 404;
      throw e;
    }

    await row.destroy({ transaction: t });

    // Touch header's updater for audit
    po.updated_by_user_id = userId;
    po.updated_at = NOW();
    await po.save({ transaction: t });

    res.json({ ok: true });
  });
};

/*
File summary:
- addAttachment: create a new attachment for a PO (notes, T&C, logistics, file URL).
- updateAttachment: edit an existing attachment row (same PO).
- removeAttachment: delete an attachment row (same PO).

Notes:
- No totals/taxes recalculation; attachments are informational.
- Restricted to DRAFT/CONFIRMED POs; blocked for CANCELLED/EXPIRED.
- Uses transactions + row locks for safety and updates PO.updated_by_user_id for audit.
*/