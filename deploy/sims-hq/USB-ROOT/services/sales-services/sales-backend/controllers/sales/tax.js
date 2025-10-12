// controllers/sales/tax.js
'use strict';

/**
 * Tax controller for Sales
 * ------------------------
 * Exposes:
 *  - GET  /:id/tax-breakup  → getTaxBreakup
 *  - POST /:id/recompute    → recompute (returns updated header + breakup)
 *  - recomputeFor(billId,t) → used by other controllers (soft recompute)
 */

const db = require('../../models');
const {
  sequelize,
  SalesBill,
  SalesBillLine,
  SalesBillCharge,
  SalesBillTaxBreakup,
} = db;

// ───────────────────────── utils ─────────────────────────
const toNum  = (v, d=0) => (Number.isFinite(+v) ? +v : d);
const clamp  = (n, min, max) => Math.min(Math.max(toNum(n, 0), min), max);
const round2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

// ─────────────────── core recompute engine ───────────────
/**
 * recomputeFor(billId, t?)
 * Rebuilds:
 *  - items_subtotal, items_tax, charges_subtotal, charges_tax
 *  - bill_discount_amount (authoritative)
 *  - taxable_total, tax_total, total_before_round, round_off (if auto), grand_total
 *  - sales_bill_tax_breakup rows (delete+insert)
 *
 * Notes:
 *  - GST-only service; supply_type = INTRA ⇒ CGST+SGST, INTER ⇒ IGST.
 *  - BEFORE_TAX bill discount is prorated across slabs (lines+charges).
 *  - AFTER_TAX reduces grand total only; taxes unchanged.
 */
async function recomputeFor(billId, t) {
  // Lock header row during recompute
  const bill = await SalesBill.findByPk(billId, { transaction: t, lock: t?.LOCK?.UPDATE });
  if (!bill) throw Object.assign(new Error('Bill not found'), { status: 404 });

  // 1) Load children
  const [lines, charges] = await Promise.all([
    SalesBillLine.findAll({ where: { bill_id: bill.id }, transaction: t }),
    SalesBillCharge.findAll({ where: { bill_id: bill.id }, transaction: t }),
  ]);

  // 2) Aggregate pre-discount figures and bucket by GST rate
  // buckets: Map<rate, { rate, taxable, tax_pre }>
  const buckets = new Map();
  const addToBucket = (rate, txbl, tax) => {
    const r = round2(clamp(rate, 0, 100));
    if (!buckets.has(r)) buckets.set(r, { rate: r, taxable: 0, tax_pre: 0 });
    const b = buckets.get(r);
    b.taxable = round2(b.taxable + round2(txbl));
    b.tax_pre = round2(b.tax_pre + round2(tax));
  };

  let items_subtotal = 0, items_tax = 0;
  for (const L of lines) {
    const rate = toNum(L.gst_rate, 0);
    const sub  = round2(toNum(L.line_subtotal, 0));
    const tax  = round2(toNum(L.line_tax, 0));
    items_subtotal = round2(items_subtotal + sub);
    items_tax      = round2(items_tax + tax);
    addToBucket(rate, sub, tax);
  }

  let charges_subtotal = 0, charges_tax = 0;
  for (const C of charges) {
    const rate = toNum(C.gst_rate, 0);
    const sub  = round2(toNum(C.taxable_amount, 0));
    const tax  = round2(toNum(C.tax_amount, 0));
    charges_subtotal = round2(charges_subtotal + sub);
    charges_tax      = round2(charges_tax + tax);
    addToBucket(rate, sub, tax);
  }

  const pre_taxable_total = round2(items_subtotal + charges_subtotal);
  const tax_pre_total     = Array.from(buckets.values()).reduce((s,b)=> round2(s + b.tax_pre), 0);

  // 3) Compute authoritative bill-level discount
  const scope = bill.bill_discount_scope || null;             // BEFORE_TAX | AFTER_TAX | null
  const dtype = bill.bill_discount_type  || 'NONE';           // NONE | PERCENT | AMOUNT
  const dval  = Math.max(0, toNum(bill.bill_discount_value, 0));
  let bill_discount_amount = 0;

  if (dtype !== 'NONE' && dval > 0) {
    if (scope === 'BEFORE_TAX') {
      const base = pre_taxable_total;
      if (dtype === 'PERCENT') bill_discount_amount = round2(base * clamp(dval, 0, 100) / 100);
      else                     bill_discount_amount = round2(Math.min(dval, base));
    } else {
      // AFTER_TAX or null ⇒ apply after adding tax
      const base = round2(pre_taxable_total + tax_pre_total);
      if (dtype === 'PERCENT') bill_discount_amount = round2(base * clamp(dval, 0, 100) / 100);
      else                     bill_discount_amount = round2(Math.min(Math.max(0, dval), base));
    }
  }

  // 4) BEFORE_TAX proration across buckets
  let taxable_total = 0;
  const bucketArr = Array.from(buckets.values()).sort((a,b)=> a.rate - b.rate);

  if (scope === 'BEFORE_TAX' && bill_discount_amount > 0 && pre_taxable_total > 0) {
    let allocated = 0;
    for (let i = 0; i < bucketArr.length; i++) {
      const b = bucketArr[i];
      if (i < bucketArr.length - 1) {
        b.discount_share = round2(bill_discount_amount * (b.taxable / pre_taxable_total));
        allocated = round2(allocated + b.discount_share);
      } else {
        b.discount_share = round2(bill_discount_amount - allocated); // remainder to fix rounding drift
      }
      b.taxable_after = round2(Math.max(0, b.taxable - b.discount_share));
      taxable_total   = round2(taxable_total + b.taxable_after);
    }
  } else {
    for (const b of bucketArr) {
      b.discount_share = 0;
      b.taxable_after  = round2(b.taxable);
      taxable_total    = round2(taxable_total + b.taxable_after);
    }
  }

  // 5) Taxes after discount (or keep pre if AFTER_TAX)
  let tax_total_after = 0;
  const taxRows = [];
  const isIntra = String(bill.supply_type).toUpperCase() === 'INTRA';

  for (const b of bucketArr) {
    const tax_after = (scope === 'BEFORE_TAX')
      ? round2(b.taxable_after * b.rate / 100)
      : round2(b.tax_pre);

    if (b.taxable_after <= 0 && tax_after <= 0) continue;

    tax_total_after = round2(tax_total_after + tax_after);

    if (b.rate === 0) continue; // skip 0% slab rows; keep table lean

    if (isIntra) {
      const cgst = round2(tax_after / 2);
      const sgst = round2(tax_after - cgst);
      taxRows.push({
        bill_id: bill.id, rate: b.rate, component: 'CGST',
        taxable_amount: b.taxable_after, tax_amount: cgst, source: null,
      });
      taxRows.push({
        bill_id: bill.id, rate: b.rate, component: 'SGST',
        taxable_amount: b.taxable_after, tax_amount: sgst, source: null,
      });
    } else {
      taxRows.push({
        bill_id: bill.id, rate: b.rate, component: 'IGST',
        taxable_amount: b.taxable_after, tax_amount: tax_after, source: null,
      });
    }
  }

  // 6) Totals & rounding
  let total_before_round = round2(taxable_total + tax_total_after);

  if (scope !== 'BEFORE_TAX' && bill_discount_amount > 0) {
    total_before_round = round2(Math.max(0, total_before_round - bill_discount_amount));
  }

  if (bill.auto_round_off) {
    const rounded = Math.round(total_before_round);
    bill.round_off = round2(rounded - total_before_round);
  }
  const grand_total = round2(total_before_round + toNum(bill.round_off, 0));

  // 7) Persist header + rebuild breakup
  bill.items_subtotal     = items_subtotal;
  bill.items_tax          = items_tax;
  bill.charges_subtotal   = charges_subtotal;
  bill.charges_tax        = charges_tax;
  bill.bill_discount_amount = bill_discount_amount;
  bill.taxable_total      = taxable_total;
  bill.tax_total          = tax_total_after;
  bill.total_before_round = total_before_round;
  bill.grand_total        = grand_total;

  await bill.save({ transaction: t });

  await SalesBillTaxBreakup.destroy({ where: { bill_id: bill.id }, transaction: t });
  if (taxRows.length) {
    await SalesBillTaxBreakup.bulkCreate(taxRows, { transaction: t });
  }

  return bill;
}

// ─────────────────── route handlers ──────────────────────
/** GET /:id/tax-breakup */
exports.getTaxBreakup = async (req, res) => {
  const rows = await SalesBillTaxBreakup.findAll({
    where: { bill_id: req.params.id },
    order: [['rate','ASC'], ['component','ASC']],
  });
  res.json({ data: rows });
};

/** POST /:id/recompute */
exports.recompute = async (req, res) => {
  const id = req.params.id;

  await sequelize.transaction(async (t) => {
    await recomputeFor(id, t);

    const [header, breakup] = await Promise.all([
      SalesBill.findByPk(id, { transaction: t }),
      SalesBillTaxBreakup.findAll({
        where: { bill_id: id },
        order: [['rate','ASC'], ['component','ASC']],
        transaction: t,
      }),
    ]);

    res.json({ data: header, tax_breakup: breakup });
  });
};

// Export utility for other controllers
exports.recomputeFor = recomputeFor;