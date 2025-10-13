// controllers/sales/charges.js
'use strict';

const db = require('../../models');
const { SalesBill, SalesBillCharge, sequelize } = db;

// optional: tax recompute helper (controllers/sales/tax.js)
let Tax = null;
try { Tax = require('./tax'); } catch (_) {}

/* ───────── helpers ───────── */
const toNum  = (v, d=0) => (Number.isFinite(+v) ? +v : d);
const clamp  = (n, min, max) => Math.min(Math.max(toNum(n, 0), min), max);
const round2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
const asBool = (v) => (typeof v === 'boolean' ? v : ['1','true','yes','on'].includes(String(v).toLowerCase()));

/** amount, gst_rate(0..100), tax_inclusive → taxable/tax/total */
function computeChargeFigures({ amount, gst_rate, tax_inclusive }) {
  const rate = clamp(gst_rate, 0, 100);
  const amt  = Math.max(0, toNum(amount, 0));

  if (asBool(tax_inclusive)) {
    const taxable = rate > 0 ? round2(amt / (1 + rate / 100)) : amt;
    const tax     = round2(amt - taxable);
    return { taxable_amount: taxable, tax_amount: tax, total_amount: round2(taxable + tax) };
  } else {
    const taxable = amt;
    const tax     = round2(taxable * rate / 100);
    return { taxable_amount: round2(taxable), tax_amount: tax, total_amount: round2(taxable + tax) };
  }
}

async function nextSortOrder(billId, t) {
  const row = await SalesBillCharge.findOne({
    where: { bill_id: billId },
    attributes: [[sequelize.fn('MAX', sequelize.col('sort_order')), 'maxso']],
    transaction: t,
  });
  const maxso = toNum(row?.get('maxso'), 0);
  return maxso + 1;
}

async function softRecompute(billId, t) {
  if (Tax && typeof Tax.recomputeFor === 'function') {
    try { await Tax.recomputeFor(billId, t); } catch (_) {}
  }
}

/* ───────── handlers ───────── */

/** POST /:id/charges */
exports.addCharge = async (req, res) => {
  const billId = req.params.id;
  const body = req.body || {};

  await sequelize.transaction(async (t) => {
    const bill = await SalesBill.findByPk(billId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!bill) throw Object.assign(new Error('Bill not found'), { status: 404 });
    if (!['quotation','unpaid'].includes(bill.status)) {
      throw Object.assign(new Error('Only QUOTATION or UNPAID bills can be modified'), { status: 400 });
    }

    const label = String(body.label || '').trim();
    if (!label) throw Object.assign(new Error('label is required'), { status: 400 });

    const amount        = toNum(body.amount, 0);
    const gst_rate      = clamp(toNum(body.gst_rate, 0), 0, 100);
    const tax_inclusive = asBool(body.tax_inclusive);

    const calc = computeChargeFigures({ amount, gst_rate, tax_inclusive });

    const row = await SalesBillCharge.create({
      bill_id: bill.id,
      label,
      amount: round2(amount),
      gst_rate,
      tax_inclusive,
      taxable_amount: calc.taxable_amount,
      tax_amount: calc.tax_amount,
      total_amount: calc.total_amount,
      sort_order: Number.isFinite(+body.sort_order) && +body.sort_order > 0
        ? +body.sort_order
        : await nextSortOrder(bill.id, t),
    }, { transaction: t });

    await softRecompute(bill.id, t);
    res.status(201).json(row);
  });
};

/** PUT /:id/charges/:chargeId */
exports.updateCharge = async (req, res) => {
  const billId = req.params.id;
  const chargeId = req.params.chargeId;
  const body = req.body || {};

  await sequelize.transaction(async (t) => {
    const bill = await SalesBill.findByPk(billId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!bill) throw Object.assign(new Error('Bill not found'), { status: 404 });
    if (!['quotation','unpaid'].includes(bill.status)) {
      throw Object.assign(new Error('Only QUOTATION or UNPAID bills can be modified'), { status: 400 });
    }

    const charge = await SalesBillCharge.findByPk(chargeId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!charge || charge.bill_id !== Number(billId)) {
      throw Object.assign(new Error('Charge not found for this bill'), { status: 404 });
    }

    if (Object.prototype.hasOwnProperty.call(body, 'label')) {
      const lbl = String(body.label || '').trim();
      if (!lbl) throw Object.assign(new Error('label cannot be empty'), { status: 400 });
      charge.label = lbl;
    }

    const amount = Object.prototype.hasOwnProperty.call(body, 'amount')
      ? toNum(body.amount, 0)
      : toNum(charge.amount, 0);

    const gst_rate = Object.prototype.hasOwnProperty.call(body, 'gst_rate')
      ? clamp(toNum(body.gst_rate, 0), 0, 100)
      : toNum(charge.gst_rate, 0);

    const tax_inclusive = Object.prototype.hasOwnProperty.call(body, 'tax_inclusive')
      ? asBool(body.tax_inclusive)
      : asBool(charge.tax_inclusive);

    const calc = computeChargeFigures({ amount, gst_rate, tax_inclusive });

    charge.amount         = round2(amount);
    charge.gst_rate       = gst_rate;
    charge.tax_inclusive  = tax_inclusive;
    charge.taxable_amount = calc.taxable_amount;
    charge.tax_amount     = calc.tax_amount;
    charge.total_amount   = calc.total_amount;

    if (Object.prototype.hasOwnProperty.call(body, 'sort_order')) {
      const ord = +body.sort_order;
      if (Number.isFinite(ord) && ord > 0) charge.sort_order = ord;
    }

    await charge.save({ transaction: t });
    await softRecompute(bill.id, t);
    res.json(charge);
  });
};

exports.listCharges = async (req, res) => {
  const billId = req.params.id;
  const rows = await db.SalesBillCharge.findAll({
    where: { bill_id: billId },
    order: [['id','ASC']],
  });
  res.json({ data: rows });
};

/** DELETE /:id/charges/:chargeId */
exports.removeCharge = async (req, res) => {
  const billId = req.params.id;
  const chargeId = req.params.chargeId;

  await sequelize.transaction(async (t) => {
    const bill = await SalesBill.findByPk(billId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!bill) throw Object.assign(new Error('Bill not found'), { status: 404 });
    if (!['quotation','unpaid'].includes(bill.status)) {
      throw Object.assign(new Error('Only QUOTATION or UNPAID bills can be modified'), { status: 400 });
    }

    const charge = await SalesBillCharge.findByPk(chargeId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!charge || charge.bill_id !== Number(billId)) {
      throw Object.assign(new Error('Charge not found for this bill'), { status: 404 });
    }

    await charge.destroy({ transaction: t });
    await softRecompute(bill.id, t);
    res.json({ ok: true });
  });
};