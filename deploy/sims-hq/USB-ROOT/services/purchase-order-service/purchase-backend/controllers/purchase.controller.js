// controllers/purchase.controller.js
const {
  sequelize,
  PurchaseOrder,
  PurchaseOrderLine,
  PurchaseOrderCharge,
  PurchaseOrderAttachment,
  PurchaseOrderAudit,
  PurchaseOrderQc,
} = require('../models');

// ------------ small helpers ------------
const N = (v, d = 0) => (v === undefined || v === null || v === '' ? d : Number(v));

const snap = (obj, keys) => {
  const out = {};
  keys.forEach(k => { if (obj[k] !== undefined) out[k] = obj[k]; });
  return out;
};

// Safe getter for possible alt column names
const pick = (row, ...names) => {
  for (const n of names) if (row[n] !== undefined) return row[n];
  return undefined;
};

// Code generator on confirm (customize to your taste)
const generatePoCode = async (po) => {
  const ts = new Date();
  const year = ts.getFullYear();
  const pad = (n) => String(n).padStart(6, '0');
  return `PO-${year}-${pad(po.id)}`;
};

// Compute header totals from lines & charges
const recomputeTotals = async (po_id, t = null) => {
  const lines = await PurchaseOrderLine.findAll({ where: { po_id }, transaction: t });
  const charges = await PurchaseOrderCharge.findAll({ where: { po_id }, transaction: t });

  let subtotal = 0;
  let discountTotal = 0;
  let taxTotal = 0;

  // ---- Lines
  for (const L of lines) {
    const qty = N(pick(L, 'qty', 'quantity'), 0);
    const unitPrice = N(pick(L, 'price_unit', 'unit_price'), 0);

    // discount either via (discount_pct) or (discount_type + discount_value)
    const pct = pick(L, 'discount_pct');
    const amt = pick(L, 'discount_amount');
    const dType = pick(L, 'discount_type') || (pct !== undefined ? 'percent' : 'amount');
    const dVal = N(pick(L, 'discount_value', 'discount_amount'), pct !== undefined ? pct : (amt || 0));

    // net unit price
    let netUnit = unitPrice;
    if (dType && String(dType).toLowerCase() === 'percent') {
      netUnit = unitPrice * (1 - dVal / 100);
      discountTotal += (unitPrice - netUnit) * qty;
    } else {
      netUnit = unitPrice - dVal;
      discountTotal += dVal * qty;
    }
    if (netUnit < 0) netUnit = 0;

    const lineSub = netUnit * qty;
    const taxRate = N(pick(L, 'tax_rate', 'tax_pct'), 0);
    const lineTax = lineSub * (taxRate / 100);
    subtotal += lineSub;
    taxTotal += lineTax;
  }

  // ---- Charges (apply on subtotal)
  let chargesTotal = 0;
  for (const C of charges) {
    const mode = (pick(C, 'calc_mode', 'charge_type') || 'flat').toString().toLowerCase(); // 'flat'|'percent'
    const val = N(pick(C, 'value', 'amount'), 0);
    let base = 0;
    if (mode === 'percent') base = subtotal * (val / 100);
    else base = val;
    const taxRate = N(pick(C, 'tax_rate', 'tax_pct'), 0);
    const taxAmt = base * (taxRate / 100);
    chargesTotal += base + taxAmt;
    taxTotal += taxAmt;
  }

  const grandTotal = subtotal + chargesTotal + taxTotal;

  const updates = snap(
    { subtotal, discount_total: discountTotal, charges_total: chargesTotal, tax_total: taxTotal, grand_total: grandTotal },
    ['subtotal', 'discount_total', 'charges_total', 'tax_total', 'grand_total']
  );

  await PurchaseOrder.update(updates, { where: { id: po_id }, transaction: t });
  return updates;
};

// Include groups for fetching a PO
const includeAll = [
  { model: PurchaseOrderLine, as: 'lines' },
  { model: PurchaseOrderCharge, as: 'charges' },
  { model: PurchaseOrderAttachment, as: 'attachments' },
  { model: PurchaseOrderQc, as: 'qc_links' },
];

// ------------- POs -------------
exports.listPOs = async (req, res, next) => {
  try {
    const { q, status, supplier_id, limit = 20, offset = 0 } = req.query;
    const where = {};
    if (status) where.status = status;
    if (supplier_id) where.supplier_id = supplier_id;
    if (q) where.po_number = q; // simple search by code/number

    const rows = await PurchaseOrder.findAndCountAll({
      where,
      limit: Number(limit),
      offset: Number(offset),
      order: [['created_at', 'DESC']],
      attributes: [
        'id','po_number','status','supplier_id','supplier_name',
        'valid_till','required_by_date','currency',
        'subtotal','discount_total','charges_total','tax_total','grand_total',
        'created_at','confirmed_at','cancelled_at'
      ].filter(Boolean),
    });
    res.json(rows);
  } catch (e) { next(e); }
};

exports.getPO = async (req, res, next) => {
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { include: includeAll });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    res.json(po);
  } catch (e) { next(e); }
};

exports.createPO = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const b = req.body || {};
    if (!b.supplier_id) return res.status(400).json({ error: 'supplier_id required' });

    const po = await PurchaseOrder.create({
      po_number: b.po_number || null,              // final code will be generated on confirm
      supplier_id: b.supplier_id,
      supplier_name: b.supplier_name || null,      // snapshot (optional)
      status: 'draft',
      required_by_date: b.required_by_date || null,
      valid_till: b.valid_till || null,
      currency: b.currency || 'INR',
      ship_to_id: b.ship_to_id || null,
      ship_to_name: b.ship_to_name || null,
      ship_to_address: b.ship_to_address || null,
      payment_terms: b.payment_terms || null,
      notes_internal: b.notes_internal || null,
      notes_vendor: b.notes_vendor || null,
      qc_mode: b.qc_mode || 'none',
      subtotal: 0, discount_total: 0, charges_total: 0, tax_total: 0, grand_total: 0,
      created_by: req.user?.id || null,
    }, { transaction: t });

    await PurchaseOrderAudit.create({
      po_id: po.id, action: 'CREATE', by_user_id: req.user?.id || null,
      meta: { ip: req.ip, body: b }, created_at: new Date(),
    }, { transaction: t });

    await t.commit();
    const fresh = await PurchaseOrder.findByPk(po.id, { include: includeAll });
    res.status(201).json(fresh);
  } catch (e) { await t.rollback(); next(e); }
};

exports.updatePO = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (po.status !== 'draft') return res.status(409).json({ error: 'Only draft POs can be edited' });

    const oldVal = po.toJSON();
    const b = req.body || {};

    await po.update({
      supplier_id: b.supplier_id ?? po.supplier_id,
      supplier_name: b.supplier_name ?? po.supplier_name,
      required_by_date: b.required_by_date ?? po.required_by_date,
      valid_till: b.valid_till ?? po.valid_till,
      currency: b.currency ?? po.currency,
      ship_to_id: b.ship_to_id ?? po.ship_to_id,
      ship_to_name: b.ship_to_name ?? po.ship_to_name,
      ship_to_address: b.ship_to_address ?? po.ship_to_address,
      payment_terms: b.payment_terms ?? po.payment_terms,
      notes_internal: b.notes_internal ?? po.notes_internal,
      notes_vendor: b.notes_vendor ?? po.notes_vendor,
      qc_mode: b.qc_mode ?? po.qc_mode,
      updated_by: req.user?.id || po.updated_by,
    }, { transaction: t });

    await PurchaseOrderAudit.create({
      po_id: po.id, action: 'UPDATE', by_user_id: req.user?.id || null,
      meta: { ip: req.ip, before: oldVal, after: po.toJSON() }, created_at: new Date(),
    }, { transaction: t });

    await recomputeTotals(po.id, t);

    await t.commit();
    const fresh = await PurchaseOrder.findByPk(po.id, { include: includeAll });
    res.json(fresh);
  } catch (e) { await t.rollback(); next(e); }
};

exports.confirmPO = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (po.status !== 'draft') return res.status(409).json({ error: 'Only draft → confirmed allowed' });

    // Must have at least one line?
    const lineCount = await PurchaseOrderLine.count({ where: { po_id: po.id }, transaction: t });
    if (lineCount === 0) return res.status(400).json({ error: 'Add at least one line before confirm' });

    // recompute totals before lock
    await recomputeTotals(po.id, t);

    const oldVal = po.toJSON();
    const code = po.po_number || await generatePoCode(po);

    await po.update({
      po_number: code,
      status: 'confirmed',
      confirmed_at: new Date(),
      approved_by: req.user?.id || null, // optional
    }, { transaction: t });

    await PurchaseOrderAudit.create({
      po_id: po.id, action: 'CONFIRM', by_user_id: req.user?.id || null,
      meta: { ip: req.ip, before: oldVal, after: po.toJSON() }, created_at: new Date(),
    }, { transaction: t });

    await t.commit();
    const fresh = await PurchaseOrder.findByPk(po.id, { include: includeAll });
    res.json(fresh);
  } catch (e) { await t.rollback(); next(e); }
};

exports.cancelPO = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (po.status === 'cancelled') return res.status(409).json({ error: 'Already cancelled' });

    const oldVal = po.toJSON();
    await po.update({ status: 'cancelled', cancelled_at: new Date(), cancelled_by: req.user?.id || null }, { transaction: t });

    await PurchaseOrderAudit.create({
      po_id: po.id, action: 'CANCEL', by_user_id: req.user?.id || null,
      meta: { ip: req.ip, before: oldVal, after: po.toJSON() }, created_at: new Date(),
    }, { transaction: t });

    await t.commit();
    res.json(po);
  } catch (e) { await t.rollback(); next(e); }
};

exports.deletePO = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (po.status !== 'draft') return res.status(409).json({ error: 'Only draft POs can be deleted' });

    await PurchaseOrderAudit.create({
      po_id: po.id, action: 'DELETE', by_user_id: req.user?.id || null,
      meta: { ip: req.ip, snapshot: po.toJSON() }, created_at: new Date(),
    }, { transaction: t });

    await po.destroy({ transaction: t });
    await t.commit();
    res.json({ ok: true });
  } catch (e) { await t.rollback(); next(e); }
};

// ------------- Lines -------------
exports.addLine = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (po.status !== 'draft') return res.status(409).json({ error: 'Only draft POs can add lines' });

    const b = req.body || {};
    if (!b.product_id && !b.product_name) return res.status(400).json({ error: 'product_id or product_name required' });

    const nextNo = (await PurchaseOrderLine.count({ where: { po_id: po.id }, transaction: t })) + 1;

    const line = await PurchaseOrderLine.create({
      po_id: po.id,
      line_no: b.line_no || nextNo,
      product_id: b.product_id || null,
      sku: b.sku || b.product_sku || null,
      product_name: b.product_name || null,
      category_id: b.category_id || null,
      category_name: b.category_name || null,
      uom_id: b.uom_id || null,
      uom_name: b.uom_name || null,
      qty: N(b.qty, 0),
      price_unit: b.price_unit !== undefined ? N(b.price_unit) : N(b.unit_price, 0),
      discount_type: b.discount_type || (b.discount_pct !== undefined ? 'percent' : 'amount'),
      discount_value: b.discount_value !== undefined ? N(b.discount_value) : N(b.discount_amount || b.discount_pct, 0),
      tax_rate: N(b.tax_rate ?? b.tax_pct, 0),
      hsn_code: b.hsn_code || b.hsn || null,
      promised_date: b.promised_date || b.required_by_date || null,
      notes: b.notes || null,
    }, { transaction: t });

    await PurchaseOrderAudit.create({
      po_id: po.id, action: 'ADD_LINE', by_user_id: req.user?.id || null,
      meta: { ip: req.ip, new: line.toJSON() }, created_at: new Date(),
    }, { transaction: t });

    await recomputeTotals(po.id, t);
    await t.commit();
    res.status(201).json(line);
  } catch (e) { await t.rollback(); next(e); }
};

exports.updateLine = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (po.status !== 'draft') return res.status(409).json({ error: 'Only draft POs can edit lines' });

    const line = await PurchaseOrderLine.findOne({ where: { id: req.params.lineId, po_id: po.id }, transaction: t });
    if (!line) return res.status(404).json({ error: 'Line not found' });

    const oldVal = line.toJSON();
    const b = req.body || {};
    await line.update({
      line_no: b.line_no ?? line.line_no,
      product_id: b.product_id ?? line.product_id,
      sku: b.sku ?? b.product_sku ?? line.sku,
      product_name: b.product_name ?? line.product_name,
      category_id: b.category_id ?? line.category_id,
      category_name: b.category_name ?? line.category_name,
      uom_id: b.uom_id ?? line.uom_id,
      uom_name: b.uom_name ?? line.uom_name,
      qty: b.qty === undefined ? line.qty : N(b.qty),
      price_unit: b.price_unit !== undefined ? N(b.price_unit) : (b.unit_price !== undefined ? N(b.unit_price) : line.price_unit),
      discount_type: b.discount_type ?? line.discount_type,
      discount_value: b.discount_value === undefined
        ? (b.discount_amount === undefined && b.discount_pct === undefined ? line.discount_value : N(b.discount_amount ?? b.discount_pct))
        : N(b.discount_value),
      tax_rate: b.tax_rate !== undefined ? N(b.tax_rate) : (b.tax_pct !== undefined ? N(b.tax_pct) : line.tax_rate),
      hsn_code: b.hsn_code ?? b.hsn ?? line.hsn_code,
      promised_date: b.promised_date ?? b.required_by_date ?? line.promised_date,
      notes: b.notes ?? line.notes,
    }, { transaction: t });

    await PurchaseOrderAudit.create({
      po_id: po.id, action: 'UPDATE_LINE', by_user_id: req.user?.id || null,
      meta: { ip: req.ip, before: oldVal, after: line.toJSON() }, created_at: new Date(),
    }, { transaction: t });

    await recomputeTotals(po.id, t);
    await t.commit();
    res.json(line);
  } catch (e) { await t.rollback(); next(e); }
};

exports.deleteLine = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (po.status !== 'draft') return res.status(409).json({ error: 'Only draft POs can delete lines' });

    const line = await PurchaseOrderLine.findOne({ where: { id: req.params.lineId, po_id: po.id }, transaction: t });
    if (!line) return res.status(404).json({ error: 'Line not found' });

    await PurchaseOrderAudit.create({
      po_id: po.id, action: 'DELETE_LINE', by_user_id: req.user?.id || null,
      meta: { ip: req.ip, old: line.toJSON() }, created_at: new Date(),
    }, { transaction: t });

    await line.destroy({ transaction: t });
    await recomputeTotals(po.id, t);
    await t.commit();
    res.json({ ok: true });
  } catch (e) { await t.rollback(); next(e); }
};

// ------------- Charges -------------
exports.addCharge = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (po.status !== 'draft') return res.status(409).json({ error: 'Only draft POs can edit charges' });

    const b = req.body || {};
    if (!b.label && !b.name) return res.status(400).json({ error: 'label (or name) required' });

    const charge = await PurchaseOrderCharge.create({
      po_id: po.id,
      label: b.label || b.name,
      calc_mode: (b.calc_mode || b.charge_type || 'flat').toLowerCase(), // 'flat'|'percent'
      value: N(b.value ?? b.amount, 0),
      tax_rate: N(b.tax_rate ?? b.tax_pct, 0),
    }, { transaction: t });

    await PurchaseOrderAudit.create({
      po_id: po.id, action: 'ADD_CHARGE', by_user_id: req.user?.id || null,
      meta: { ip: req.ip, new: charge.toJSON() }, created_at: new Date(),
    }, { transaction: t });

    await recomputeTotals(po.id, t);
    await t.commit();
    res.status(201).json(charge);
  } catch (e) { await t.rollback(); next(e); }
};

exports.updateCharge = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (po.status !== 'draft') return res.status(409).json({ error: 'Only draft POs can edit charges' });

    const charge = await PurchaseOrderCharge.findOne({ where: { id: req.params.chargeId, po_id: po.id }, transaction: t });
    if (!charge) return res.status(404).json({ error: 'Charge not found' });

    const oldVal = charge.toJSON();
    const b = req.body || {};
    await charge.update({
      label: b.label ?? b.name ?? charge.label,
      calc_mode: (b.calc_mode ?? b.charge_type ?? charge.calc_mode),
      value: b.value === undefined ? (b.amount === undefined ? charge.value : N(b.amount)) : N(b.value),
      tax_rate: b.tax_rate !== undefined ? N(b.tax_rate) : (b.tax_pct !== undefined ? N(b.tax_pct) : charge.tax_rate),
    }, { transaction: t });

    await PurchaseOrderAudit.create({
      po_id: po.id, action: 'UPDATE_CHARGE', by_user_id: req.user?.id || null,
      meta: { ip: req.ip, before: oldVal, after: charge.toJSON() }, created_at: new Date(),
    }, { transaction: t });

    await recomputeTotals(po.id, t);
    await t.commit();
    res.json(charge);
  } catch (e) { await t.rollback(); next(e); }
};

exports.deleteCharge = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (po.status !== 'draft') return res.status(409).json({ error: 'Only draft POs can delete charges' });

    const charge = await PurchaseOrderCharge.findOne({ where: { id: req.params.chargeId, po_id: po.id }, transaction: t });
    if (!charge) return res.status(404).json({ error: 'Charge not found' });

    await PurchaseOrderAudit.create({
      po_id: po.id, action: 'DELETE_CHARGE', by_user_id: req.user?.id || null,
      meta: { ip: req.ip, old: charge.toJSON() }, created_at: new Date(),
    }, { transaction: t });

    await charge.destroy({ transaction: t });
    await recomputeTotals(po.id, t);
    await t.commit();
    res.json({ ok: true });
  } catch (e) { await t.rollback(); next(e); }
};

// ------------- Attachments -------------
exports.addAttachment = async (req, res, next) => {
  try {
    const po = await PurchaseOrder.findByPk(req.params.id);
    if (!po) return res.status(404).json({ error: 'PO not found' });

    const b = req.body || {};
    const url = b.url || b.file_url;
    if (!url) return res.status(400).json({ error: 'url (file_url) required' });

    const att = await PurchaseOrderAttachment.create({
      po_id: po.id,
      kind: b.kind || 'other',
      url,
      file_name: b.file_name || b.filename || null,
      file_type: b.file_type || b.mime || null,
      uploaded_by: req.user?.id || null,
    });

    await PurchaseOrderAudit.create({
      po_id: po.id, action: 'ADD_ATTACHMENT', by_user_id: req.user?.id || null,
      meta: { ip: req.ip, new: att.toJSON() }, created_at: new Date(),
    });

    res.status(201).json(att);
  } catch (e) { next(e); }
};

exports.deleteAttachment = async (req, res, next) => {
  try {
    const att = await PurchaseOrderAttachment.findOne({ where: { id: req.params.attId, po_id: req.params.id } });
    if (!att) return res.status(404).json({ error: 'Attachment not found' });

    await PurchaseOrderAudit.create({
      po_id: att.po_id, action: 'DELETE_ATTACHMENT', by_user_id: req.user?.id || null,
      meta: { ip: req.ip, old: att.toJSON() }, created_at: new Date(),
    });

    await att.destroy();
    res.json({ ok: true });
  } catch (e) { next(e); }
};

// ------------- QC assignment -------------
exports.assignQc = async (req, res, next) => {
  try {
    const po = await PurchaseOrder.findByPk(req.params.id);
    if (!po) return res.status(404).json({ error: 'PO not found' });

    const b = req.body || {};
    if (!b.template_id) return res.status(400).json({ error: 'template_id required' });

    const link = await PurchaseOrderQc.create({
      po_id: po.id,
      template_id: b.template_id,
      level: b.level || b.scope || (b.line_id ? 'line' : 'header'),
      line_id: b.line_id || b.po_item_id || null,
    });

    await PurchaseOrderAudit.create({
      po_id: po.id, action: 'ADD_QC', by_user_id: req.user?.id || null,
      meta: { ip: req.ip, new: link.toJSON() }, created_at: new Date(),
    });

    res.status(201).json(link);
  } catch (e) { next(e); }
};

exports.updateQc = async (req, res, next) => {
  try {
    const link = await PurchaseOrderQc.findOne({ where: { id: req.params.qcId, po_id: req.params.id } });
    if (!link) return res.status(404).json({ error: 'QC link not found' });

    const b = req.body || {};
    const oldVal = link.toJSON();

    await link.update({
      template_id: b.template_id ?? link.template_id,
      level: (b.level ?? b.scope) ?? link.level,
      line_id: (b.line_id ?? b.po_item_id) ?? link.line_id,
    });

    await PurchaseOrderAudit.create({
      po_id: link.po_id, action: 'UPDATE_QC', by_user_id: req.user?.id || null,
      meta: { ip: req.ip, before: oldVal, after: link.toJSON() }, created_at: new Date(),
    });

    res.json(link);
  } catch (e) { next(e); }
};

exports.deleteQc = async (req, res, next) => {
  try {
    const link = await PurchaseOrderQc.findOne({ where: { id: req.params.qcId, po_id: req.params.id } });
    if (!link) return res.status(404).json({ error: 'QC link not found' });

    await PurchaseOrderAudit.create({
      po_id: link.po_id, action: 'DELETE_QC', by_user_id: req.user?.id || null,
      meta: { ip: req.ip, old: link.toJSON() }, created_at: new Date(),
    });

    await link.destroy();
    res.json({ ok: true });
  } catch (e) { next(e); }
};

module.exports = exports;