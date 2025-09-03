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

const { Op } = require('sequelize');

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

// Present a PO in the shape the frontend expects
const presentPO = (data) => {
  const j = data?.toJSON ? data.toJSON() : data;

  // PO header: expose po_number (alias of DB column `code`)
  j.po_number = j.po_number ?? j.code ?? null;
  delete j.code;

  // Lines: alias DB names → UI names
  if (Array.isArray(j.lines)) {
    j.lines = j.lines.map(l => ({
      ...l,
      sku: l.sku ?? l.product_sku,
      price_unit: l.price_unit ?? l.unit_price,
      tax_rate: l.tax_rate ?? l.tax_pct,
      hsn_code: l.hsn_code ?? l.hsn,
    }));
  }

  // Charges: alias DB names → UI names
  if (Array.isArray(j.charges)) {
    j.charges = j.charges.map(c => ({
      ...c,
      label: c.label ?? c.name,
      calc_mode: (c.calc_mode ?? c.charge_type ?? '').toString().toLowerCase(), // 'flat' | 'percent'
      tax_rate: c.tax_rate ?? c.tax_pct,
    }));
  }

  // Attachments: alias DB names → UI names
  if (Array.isArray(j.attachments)) {
    j.attachments = j.attachments.map(a => ({
      ...a,
      url: a.url ?? a.file_url,
      file_name: a.file_name ?? a.caption,
    }));
  }

  // QC links: alias DB names → UI names
  if (Array.isArray(j.qc_links)) {
    j.qc_links = j.qc_links.map(q => ({
      ...q,
      level: (q.level ?? q.scope ?? 'HEADER').toString().toLowerCase(), // 'header' | 'line'
      line_id: q.line_id ?? q.po_item_id ?? null,
      template_id: q.template_id,
    }));
  }

  return j;
};

// Code generator on confirm (customize to taste)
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
  let chargesTotal = 0; // pre-tax charges total

  // ---- Lines
  for (const L of lines) {
    const qty = N(pick(L, 'qty', 'quantity'), 0);
    const unitPrice = N(pick(L, 'price_unit', 'unit_price'), 0);

    // discount via (discount_type + discount_value) or percent helper
    const pct = pick(L, 'discount_pct');
    const amt = pick(L, 'discount_amount');
    const dType = (pick(L, 'discount_type') || (pct !== undefined ? 'PERCENT' : 'AMOUNT')).toString().toLowerCase();
    const dVal = N(pick(L, 'discount_value', 'discount_amount'), pct !== undefined ? pct : (amt || 0));

    let netUnit = unitPrice;
    if (dType === 'percent') {
      netUnit = unitPrice * (1 - dVal / 100);
      discountTotal += (unitPrice - netUnit) * qty;
    } else if (dType === 'amount') {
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
  for (const C of charges) {
    const mode = (pick(C, 'calc_mode', 'charge_type') || 'flat').toString().toLowerCase(); // 'flat'|'percent'
    const val = N(pick(C, 'value', 'amount'), 0);

    const base = mode === 'percent' ? subtotal * (val / 100) : val;
    const taxRate = N(pick(C, 'tax_rate', 'tax_pct'), 0);
    const taxAmt = base * (taxRate / 100);

    chargesTotal += base; // keep charges pre-tax here
    taxTotal += taxAmt;
  }

  const grandTotal = subtotal + chargesTotal + taxTotal;

  const updates = snap(
    {
      subtotal,
      discount_total: discountTotal,
      charges_total: chargesTotal,
      tax_total: taxTotal,
      grand_total: grandTotal,
    },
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

/* ===================== POs ===================== */
exports.listPOs = async (req, res, next) => {
  try {
    const { q, status, supplier_id, limit = 20, offset = 0 } = req.query;
    const where = {};
    if (status) where.status = status;
    if (supplier_id) where.supplier_id = supplier_id;
    if (q) where.code = { [Op.like]: `%${q}%` }; // DB column is `code`

    const rows = await PurchaseOrder.findAndCountAll({
      where,
      limit: Number(limit),
      offset: Number(offset),
      order: [['created_at', 'DESC']],
      // alias DB `code` as `po_number` for list view
      attributes: [
        'id',
        ['code', 'po_number'],
        'status',
        'supplier_id',
        'supplier_name',
        'valid_till',
        'required_by_date',
        'currency',
        'subtotal',
        'discount_total',
        'charges_total',
        'tax_total',
        'grand_total',
        'created_at',
        'confirmed_at',
        'cancelled_at',
      ],
    });

    res.json(rows);
  } catch (e) { next(e); }
};

exports.getPO = async (req, res, next) => {
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { include: includeAll });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    res.json(presentPO(po));
  } catch (e) { next(e); }
};

exports.createPO = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const b = req.body || {};
    if (!b.supplier_id) return res.status(400).json({ error: 'supplier_id required' });

    const po = await PurchaseOrder.create({
      code: b.code ?? b.po_number ?? null, // final code will be generated on confirm
      supplier_id: b.supplier_id,
      supplier_name: b.supplier_name ?? null,
      status: 'draft',
      required_by_date: b.required_by_date ?? null,
      valid_till: b.valid_till ?? null,
      currency: b.currency ?? 'INR',
      ship_to_name: b.ship_to_name ?? null,
      ship_to_address: b.ship_to_address ?? null,
      payment_terms: b.payment_terms ?? null,
      notes_internal: b.notes_internal ?? null,
      notes_vendor: b.notes_vendor ?? null,
      qc_mode: b.qc_mode ?? 'none',
      subtotal: 0, discount_total: 0, charges_total: 0, tax_total: 0, grand_total: 0,
      created_by: (req.user && req.user.id) ?? 0, // satisfy NOT NULL even if backend isn't decoding JWT
    }, { transaction: t });

    await PurchaseOrderAudit.create({
      po_id: po.id,
      action: 'CREATE',
      actor_id: (req.user && req.user.id) ?? null,
      ip: req.ip,
      old_value: null,
      new_value: { body: b },
    }, { transaction: t });

    await t.commit();

    const fresh = await PurchaseOrder.findByPk(po.id, { include: includeAll });
    res.status(201).json(presentPO(fresh));
  } catch (e) { await t.rollback(); next(e); }
};

exports.updatePO = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (po.status !== 'draft') return res.status(409).json({ error: 'Only draft POs can be edited' });

    const before = po.toJSON();
    const b = req.body || {};

    await po.update({
      supplier_id: b.supplier_id ?? po.supplier_id,
      supplier_name: b.supplier_name ?? po.supplier_name,
      required_by_date: b.required_by_date ?? po.required_by_date,
      valid_till: b.valid_till ?? po.valid_till,
      currency: b.currency ?? po.currency,
      ship_to_name: b.ship_to_name ?? po.ship_to_name,
      ship_to_address: b.ship_to_address ?? po.ship_to_address,
      payment_terms: b.payment_terms ?? po.payment_terms,
      notes_internal: b.notes_internal ?? po.notes_internal,
      notes_vendor: b.notes_vendor ?? po.notes_vendor,
      qc_mode: b.qc_mode ?? po.qc_mode,
    }, { transaction: t });

    await PurchaseOrderAudit.create({
      po_id: po.id,
      action: 'UPDATE',
      actor_id: (req.user && req.user.id) ?? null,
      ip: req.ip,
      old_value: before,
      new_value: po.toJSON(),
    }, { transaction: t });

    await recomputeTotals(po.id, t);

    await t.commit();
    const fresh = await PurchaseOrder.findByPk(po.id, { include: includeAll });
    res.json(presentPO(fresh));
  } catch (e) { await t.rollback(); next(e); }
};

exports.confirmPO = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (po.status !== 'draft') return res.status(409).json({ error: 'Only draft → confirmed allowed' });

    const lineCount = await PurchaseOrderLine.count({ where: { po_id: po.id }, transaction: t });
    if (lineCount === 0) return res.status(400).json({ error: 'Add at least one line before confirm' });

    // recompute totals before lock
    await recomputeTotals(po.id, t);

    const before = po.toJSON();
    const code = po.code || req.body?.code || await generatePoCode(po);

    await po.update({
      code,
      status: 'confirmed',
      confirmed_at: new Date(),
      approved_by: (req.user && req.user.id) ?? null,
    }, { transaction: t });

    await PurchaseOrderAudit.create({
      po_id: po.id,
      action: 'CONFIRM',
      actor_id: (req.user && req.user.id) ?? null,
      ip: req.ip,
      old_value: before,
      new_value: po.toJSON(),
    }, { transaction: t });

    await t.commit();
    const fresh = await PurchaseOrder.findByPk(po.id, { include: includeAll });
    res.json(presentPO(fresh));
  } catch (e) { await t.rollback(); next(e); }
};

exports.cancelPO = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (po.status === 'cancelled') return res.status(409).json({ error: 'Already cancelled' });

    const before = po.toJSON();
    await po.update({
      status: 'cancelled',
      cancelled_at: new Date(),
      cancelled_by: (req.user && req.user.id) ?? null,
    }, { transaction: t });

    await PurchaseOrderAudit.create({
      po_id: po.id,
      action: 'CANCEL',
      actor_id: (req.user && req.user.id) ?? null,
      ip: req.ip,
      old_value: before,
      new_value: po.toJSON(),
    }, { transaction: t });

    await t.commit();
    const fresh = await PurchaseOrder.findByPk(po.id, { include: includeAll });
    res.json(presentPO(fresh));
  } catch (e) { await t.rollback(); next(e); }
};

exports.deletePO = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (po.status !== 'draft') return res.status(409).json({ error: 'Only draft POs can be deleted' });

    await PurchaseOrderAudit.create({
      po_id: po.id,
      action: 'DELETE',
      actor_id: (req.user && req.user.id) ?? null,
      ip: req.ip,
      old_value: po.toJSON(),
      new_value: null,
    }, { transaction: t });

    await po.destroy({ transaction: t });
    await t.commit();
    res.json({ ok: true });
  } catch (e) { await t.rollback(); next(e); }
};

/* ===================== Lines ===================== */
exports.addLine = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (po.status !== 'draft') return res.status(409).json({ error: 'Only draft POs can add lines' });

    const b = req.body || {};
    if (!b.product_id && !b.product_name) {
      return res.status(400).json({ error: 'product_id or product_name required' });
    }

    const nextNo = (await PurchaseOrderLine.count({ where: { po_id: po.id }, transaction: t })) + 1;

    // Normalize discounts for DB enum ('NONE' | 'PERCENT' | 'AMOUNT')
    let dType = b.discount_type;
    if (!dType) dType = (b.discount_pct !== undefined) ? 'PERCENT' : (b.discount_value || b.discount_amount) ? 'AMOUNT' : 'NONE';
    dType = String(dType).toUpperCase();
    if (!['NONE', 'PERCENT', 'AMOUNT'].includes(dType)) dType = 'NONE';

    const dVal = b.discount_value !== undefined ? N(b.discount_value)
               : b.discount_amount !== undefined ? N(b.discount_amount)
               : b.discount_pct !== undefined ? N(b.discount_pct)
               : 0;

    const line = await PurchaseOrderLine.create({
      po_id: po.id,
      line_no: b.line_no || nextNo,
      product_id: b.product_id ?? null,
      product_sku: b.product_sku ?? b.sku ?? null,
      product_name: b.product_name ?? null,
      uom_id: b.uom_id ?? null,
      qty: N(b.qty, 0),
      unit_price: b.unit_price !== undefined ? N(b.unit_price) : N(b.price_unit, 0),
      discount_type: dType,
      discount_value: dVal,
      tax_pct: N(b.tax_pct ?? b.tax_rate, 0),
      hsn: b.hsn ?? b.hsn_code ?? null,
    }, { transaction: t });

    await PurchaseOrderAudit.create({
      po_id: po.id,
      action: 'ADD_LINE',
      actor_id: (req.user && req.user.id) ?? null,
      ip: req.ip,
      old_value: null,
      new_value: line.toJSON(),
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

    const before = line.toJSON();
    const b = req.body || {};

    // normalize discount fields
    let dType = b.discount_type ?? line.discount_type;
    if (!dType && (b.discount_pct !== undefined || b.discount_amount !== undefined)) {
      dType = (b.discount_pct !== undefined) ? 'PERCENT' : 'AMOUNT';
    }
    dType = dType ? String(dType).toUpperCase() : 'NONE';
    if (!['NONE', 'PERCENT', 'AMOUNT'].includes(dType)) dType = 'NONE';

    const dVal = (b.discount_value !== undefined)
      ? N(b.discount_value)
      : (b.discount_amount !== undefined || b.discount_pct !== undefined)
        ? N(b.discount_amount ?? b.discount_pct)
        : line.discount_value;

    await line.update({
      line_no: b.line_no ?? line.line_no,
      product_id: b.product_id ?? line.product_id,
      product_sku: b.product_sku ?? b.sku ?? line.product_sku,
      product_name: b.product_name ?? line.product_name,
      uom_id: b.uom_id ?? line.uom_id,
      qty: b.qty === undefined ? line.qty : N(b.qty),
      unit_price: b.unit_price !== undefined ? N(b.unit_price) :
                  (b.price_unit !== undefined ? N(b.price_unit) : line.unit_price),
      discount_type: dType,
      discount_value: dVal,
      tax_pct: b.tax_pct !== undefined ? N(b.tax_pct) :
               (b.tax_rate !== undefined ? N(b.tax_rate) : line.tax_pct),
      hsn: b.hsn ?? b.hsn_code ?? line.hsn,
    }, { transaction: t });

    await PurchaseOrderAudit.create({
      po_id: po.id,
      action: 'UPDATE_LINE',
      actor_id: (req.user && req.user.id) ?? null,
      ip: req.ip,
      old_value: before,
      new_value: line.toJSON(),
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
      po_id: po.id,
      action: 'DELETE_LINE',
      actor_id: (req.user && req.user.id) ?? null,
      ip: req.ip,
      old_value: line.toJSON(),
      new_value: null,
    }, { transaction: t });

    await line.destroy({ transaction: t });
    await recomputeTotals(po.id, t);
    await t.commit();
    res.json({ ok: true });
  } catch (e) { await t.rollback(); next(e); }
};

/* ===================== Charges ===================== */
exports.addCharge = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { transaction: t });
    if (!po) return res.status(404).json({ error: 'PO not found' });
    if (po.status !== 'draft') return res.status(409).json({ error: 'Only draft POs can edit charges' });

    const b = req.body || {};
    const label = b.label || b.name;
    if (!label) return res.status(400).json({ error: 'label (or name) required' });

    const mode = (b.calc_mode || b.charge_type || 'flat').toString().toLowerCase();
    const charge = await PurchaseOrderCharge.create({
      po_id: po.id,
      name: label,
      charge_type: mode === 'percent' ? 'PERCENT' : 'FLAT',
      value: N(b.value ?? b.amount, 0),
      tax_pct: N(b.tax_rate ?? b.tax_pct, 0),
    }, { transaction: t });

    await PurchaseOrderAudit.create({
      po_id: po.id,
      action: 'ADD_CHARGE',
      actor_id: (req.user && req.user.id) ?? null,
      ip: req.ip,
      old_value: null,
      new_value: charge.toJSON(),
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

    const before = charge.toJSON();
    const b = req.body || {};
    const mode = (b.calc_mode ?? b.charge_type ?? charge.charge_type).toString().toLowerCase();

    await charge.update({
      name: b.label ?? b.name ?? charge.name,
      charge_type: mode === 'percent' ? 'PERCENT' : 'FLAT',
      value: b.value === undefined ? (b.amount === undefined ? charge.value : N(b.amount)) : N(b.value),
      tax_pct: b.tax_pct !== undefined ? N(b.tax_pct) :
               (b.tax_rate !== undefined ? N(b.tax_rate) : charge.tax_pct),
    }, { transaction: t });

    await PurchaseOrderAudit.create({
      po_id: po.id,
      action: 'UPDATE_CHARGE',
      actor_id: (req.user && req.user.id) ?? null,
      ip: req.ip,
      old_value: before,
      new_value: charge.toJSON(),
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
      po_id: po.id,
      action: 'DELETE_CHARGE',
      actor_id: (req.user && req.user.id) ?? null,
      ip: req.ip,
      old_value: charge.toJSON(),
      new_value: null,
    }, { transaction: t });

    await charge.destroy({ transaction: t });
    await recomputeTotals(po.id, t);
    await t.commit();
    res.json({ ok: true });
  } catch (e) { await t.rollback(); next(e); }
};

/* ===================== Attachments ===================== */
exports.addAttachment = async (req, res, next) => {
  try {
    const po = await PurchaseOrder.findByPk(req.params.id);
    if (!po) return res.status(404).json({ error: 'PO not found' });

    const b = req.body || {};
    const file_url = b.file_url || b.url;
    if (!file_url) return res.status(400).json({ error: 'file_url (or url) required' });

    const att = await PurchaseOrderAttachment.create({
      po_id: po.id,
      kind: b.kind || 'other',
      file_url,
      caption: b.caption || b.file_name || null,
      uploaded_by: (req.user && req.user.id) ?? null,
    });

    await PurchaseOrderAudit.create({
      po_id: po.id,
      action: 'ADD_ATTACHMENT',
      actor_id: (req.user && req.user.id) ?? null,
      ip: req.ip,
      old_value: null,
      new_value: att.toJSON(),
    });

    res.status(201).json(att);
  } catch (e) { next(e); }
};

exports.deleteAttachment = async (req, res, next) => {
  try {
    const att = await PurchaseOrderAttachment.findOne({ where: { id: req.params.attId, po_id: req.params.id } });
    if (!att) return res.status(404).json({ error: 'Attachment not found' });

    await PurchaseOrderAudit.create({
      po_id: att.po_id,
      action: 'DELETE_ATTACHMENT',
      actor_id: (req.user && req.user.id) ?? null,
      ip: req.ip,
      old_value: att.toJSON(),
      new_value: null,
    });

    await att.destroy();
    res.json({ ok: true });
  } catch (e) { next(e); }
};

/* ===================== QC assignment ===================== */
exports.assignQc = async (req, res, next) => {
  try {
    const po = await PurchaseOrder.findByPk(req.params.id);
    if (!po) return res.status(404).json({ error: 'PO not found' });

    const b = req.body || {};
    if (!b.template_id) return res.status(400).json({ error: 'template_id required' });

    const scope = (b.level || b.scope || (b.line_id ? 'line' : 'header')).toString().toUpperCase(); // HEADER | LINE

    const link = await PurchaseOrderQc.create({
      po_id: po.id,
      template_id: b.template_id,
      scope: scope === 'LINE' ? 'LINE' : 'HEADER',
      po_item_id: b.line_id || b.po_item_id || null,
    });

    await PurchaseOrderAudit.create({
      po_id: po.id,
      action: 'ADD_QC',
      actor_id: (req.user && req.user.id) ?? null,
      ip: req.ip,
      old_value: null,
      new_value: link.toJSON(),
    });

    res.status(201).json(link);
  } catch (e) { next(e); }
};

exports.updateQc = async (req, res, next) => {
  try {
    const link = await PurchaseOrderQc.findOne({ where: { id: req.params.qcId, po_id: req.params.id } });
    if (!link) return res.status(404).json({ error: 'QC link not found' });

    const b = req.body || {};
    const before = link.toJSON();
    const scope = (b.level ?? b.scope ?? link.scope).toString().toUpperCase();

    await link.update({
      template_id: b.template_id ?? link.template_id,
      scope: scope === 'LINE' ? 'LINE' : 'HEADER',
      po_item_id: (b.line_id ?? b.po_item_id) ?? link.po_item_id,
    });

    await PurchaseOrderAudit.create({
      po_id: link.po_id,
      action: 'UPDATE_QC',
      actor_id: (req.user && req.user.id) ?? null,
      ip: req.ip,
      old_value: before,
      new_value: link.toJSON(),
    });

    res.json(link);
  } catch (e) { next(e); }
};

exports.deleteQc = async (req, res, next) => {
  try {
    const link = await PurchaseOrderQc.findOne({ where: { id: req.params.qcId, po_id: req.params.id } });
    if (!link) return res.status(404).json({ error: 'QC link not found' });

    await PurchaseOrderAudit.create({
      po_id: link.po_id,
      action: 'DELETE_QC',
      actor_id: (req.user && req.user.id) ?? null,
      ip: req.ip,
      old_value: link.toJSON(),
      new_value: null,
    });

    await link.destroy();
    res.json({ ok: true });
  } catch (e) { next(e); }
};

module.exports = exports;