// controllers/purchaseOrders/tax.js
'use strict';

/**
 * Tax controller
 * --------------
 * Responsibilities:
 *  - Recompute header totals + tax breakup for a PO from its lines & charges.
 *  - Decide intra vs inter state to split CGST/SGST or IGST.
 *  - Prorate bill-level discount (BEFORE_TAX) across GST slabs.
 *  - Keep AFTER_TAX discount from changing taxes (reduces grand total only).
 *
 * Exposed:
 *  - GET  /:id/tax-breakup  → getTaxBreakup
 *  - POST /:id/recompute    → recompute (and return updated header + breakup)
 *  - recomputeFor(poId, t)  → utility used by other controllers (softRecompute)
 */

const db = require('../../models');
const {
  PurchaseOrder,
  PurchaseOrderLine,
  PurchaseOrderCharge,
  PurchaseOrderTaxBreakup,
  sequelize,
} = db;

// ---------- tiny utils ----------
const toNum   = (v, d=0) => (Number.isFinite(+v) ? +v : d);
const clamp   = (n, min, max) => Math.min(Math.max(toNum(n, 0), min), max);
const round2  = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
const sameStr = (a,b) => (String(a||'').trim().toLowerCase() === String(b||'').trim().toLowerCase());

// ---------- core recompute ----------
/**
 * recomputeFor(poId, t?)  ❯ recalculates:
 *  - items_subtotal, items_tax, charges_subtotal, charges_tax
 *  - bill_discount_amount (server-authoritative)
 *  - taxable_total, tax_total, total_before_round, round_off (if auto), grand_total
 *  - purchase_order_tax_breakup rows (delete+insert)
 */
async function recomputeFor(poId, t) {
  // Lock PO for update while recomputing
  const po = await PurchaseOrder.findByPk(poId, { transaction: t, lock: t?.LOCK?.UPDATE });
  if (!po) throw Object.assign(new Error('PO not found'), { status: 404 });

  // 1) Load lines & charges
  const [lines, charges] = await Promise.all([
    PurchaseOrderLine.findAll({ where: { po_id: po.id }, transaction: t }),
    PurchaseOrderCharge.findAll({ where: { po_id: po.id }, transaction: t }),
  ]);

  // 2) Aggregate pre-discount figures + build rate buckets
  //    bucket[rate] = { rate, taxable, tax_pre }  // tax_pre = sum of (line_tax + charge.tax_amount)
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
    const rate = toNum(L.tax_pct, 0);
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

  // 3) Compute server-authoritative bill discount amount
  const scope = po.bill_discount_scope || null;            // BEFORE_TAX | AFTER_TAX | null
  const dtype = po.bill_discount_type  || 'NONE';          // NONE | PERCENT | AMOUNT
  const dval  = Math.max(0, toNum(po.bill_discount_value, 0));
  let bill_discount_amount = 0;

  if (dtype !== 'NONE' && dval > 0) {
    if (scope === 'BEFORE_TAX') {
      const base = pre_taxable_total;
      if (dtype === 'PERCENT') bill_discount_amount = round2(base * clamp(dval, 0, 100) / 100);
      else                     bill_discount_amount = round2(Math.min(dval, base));
    } else { // AFTER_TAX or null → treat as AFTER_TAX
      const taxPart = (po.tax_regime === 'GST') ? tax_pre_total : 0; // NON_GST ignores any pre-tax sums
      const base = round2(pre_taxable_total + taxPart);
      if (dtype === 'PERCENT') bill_discount_amount = round2(base * clamp(dval, 0, 100) / 100);
      else                     bill_discount_amount = round2(Math.min(Math.max(0, dval), base));
    }
  }

  // 4) Apply BEFORE_TAX proration across rate buckets
  //    AFTER_TAX → taxable unchanged; taxes unchanged
  let taxable_total = 0;
  const bucketArr = Array.from(buckets.values()).sort((a,b)=> a.rate - b.rate);

  if (scope === 'BEFORE_TAX' && bill_discount_amount > 0 && pre_taxable_total > 0) {
    // first pass: proportional split of discount
    let allocated = 0;
    for (let i = 0; i < bucketArr.length; i++) {
      const b = bucketArr[i];
      if (i < bucketArr.length - 1) {
        b.discount_share = round2(bill_discount_amount * (b.taxable / pre_taxable_total));
        allocated = round2(allocated + b.discount_share);
      } else {
        // last bucket picks remainder to fix rounding drift
        b.discount_share = round2(bill_discount_amount - allocated);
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

  // 5) Compute taxes after discount (or keep pre if AFTER_TAX)
  let tax_total_after = 0;
  const taxRows = []; // to insert into purchase_order_tax_breakup
  const isIntra = (po.tax_regime === 'GST') &&
                  po.ship_from_state && po.ship_to_state &&
                  sameStr(po.ship_from_state, po.ship_to_state);

  for (const b of bucketArr) {
    // If NON_GST regime, force 0 tax irrespective of stored per-line/charge numbers
    const effectiveRate = (po.tax_regime === 'GST') ? b.rate : 0;
    const tax_after = (scope === 'BEFORE_TAX')
      ? round2(b.taxable_after * effectiveRate / 100)
      : round2(b.tax_pre); // AFTER_TAX keeps original tax

    // For tiny noise: if taxable is 0 and tax is 0, we can skip rows
    if (b.taxable_after <= 0 && tax_after <= 0) continue;

    tax_total_after = round2(tax_total_after + tax_after);

    if (po.tax_regime !== 'GST' || effectiveRate === 0) {
      // No GST: skip detailed rows (or you could add IGST=0 rows if you want visible 0% slab)
      continue;
    }

    if (isIntra) {
      // split CGST/SGST; keep sum = tax_after
      const cgst = round2(tax_after / 2);
      const sgst = round2(tax_after - cgst); // remainder to SGST
      taxRows.push({
        po_id: po.id,
        rate: b.rate,
        component: 'CGST',
        taxable_amount: b.taxable_after,
        tax_amount: cgst,
        source: null, // aggregated
      });
      taxRows.push({
        po_id: po.id,
        rate: b.rate,
        component: 'SGST',
        taxable_amount: b.taxable_after,
        tax_amount: sgst,
        source: null,
      });
    } else {
      // inter-state → IGST full
      taxRows.push({
        po_id: po.id,
        rate: b.rate,
        component: 'IGST',
        taxable_amount: b.taxable_after,
        tax_amount: tax_after,
        source: null,
      });
    }
  }

  // 6) Totals & rounding
  let total_before_round = round2(taxable_total + tax_total_after);

  // For AFTER_TAX discount, subtract now from the total (taxes unchanged)
  if (scope !== 'BEFORE_TAX' && bill_discount_amount > 0) {
    total_before_round = round2(Math.max(0, total_before_round - bill_discount_amount));
  }

  // Auto round-off to nearest integer (₹)
  if (po.auto_round_off) {
    const rounded = Math.round(total_before_round);
    po.round_off = round2(rounded - total_before_round);
  }
  const grand_total = round2(total_before_round + toNum(po.round_off, 0));

  // 7) Persist header + replace breakup rows
  po.items_subtotal     = items_subtotal;
  po.items_tax          = (po.tax_regime === 'GST') ? items_tax : 0;     // safety for NON_GST
  po.charges_subtotal   = charges_subtotal;
  po.charges_tax        = (po.tax_regime === 'GST') ? charges_tax : 0;   // safety for NON_GST
  po.bill_discount_amount = bill_discount_amount;
  po.taxable_total      = taxable_total;
  po.tax_total          = (po.tax_regime === 'GST') ? tax_total_after : 0;
  po.total_before_round = total_before_round; // already accounts for regime and AFTER_TAX discount
  po.grand_total        = grand_total;

  await po.save({ transaction: t });

  // Refresh breakup table
  await PurchaseOrderTaxBreakup.destroy({ where: { po_id: po.id }, transaction: t });
  if (taxRows.length) {
    await PurchaseOrderTaxBreakup.bulkCreate(taxRows, { transaction: t });
  }

  return po; // updated header (caller may refetch with includes if needed)
}

// ---------- route handlers ----------
/** GET /:id/tax-breakup → return breakup rows as-is */
exports.getTaxBreakup = async (req, res) => {
  const rows = await PurchaseOrderTaxBreakup.findAll({
    where: { po_id: req.params.id },
    order: [['rate','ASC'], ['component','ASC']],
  });
  res.json({ data: rows });
};

/** POST /:id/recompute → run recompute and return fresh header + breakup */
exports.recompute = async (req, res) => {
  const id = req.params.id;

  await sequelize.transaction(async (t) => {
    await recomputeFor(id, t);

    // return updated header + breakup
    const [po, breakup] = await Promise.all([
      PurchaseOrder.findByPk(id, { transaction: t }),
      PurchaseOrderTaxBreakup.findAll({
        where: { po_id: id },
        order: [['rate','ASC'], ['component','ASC']],
        transaction: t,
      }),
    ]);

    res.json({ data: po, tax_breakup: breakup });
  });
};

// export the utility so other controllers can "soft" call it
exports.recomputeFor = recomputeFor;

/* -----------------------------------------------------------------------
Summary (this file):
- recomputeFor(poId, t): central engine; aggregates lines & charges by GST rate,
  computes bill-level discount (BEFORE_TAX prorated by slab; AFTER_TAX leaves tax
  unchanged), decides CGST/SGST vs IGST by ship-from/to states, updates header totals,
  and rebuilds purchase_order_tax_breakup rows.
- getTaxBreakup: returns current breakup rows for a PO.
- recompute: endpoint to trigger recompute and return the updated header + breakup.
------------------------------------------------------------------------- */