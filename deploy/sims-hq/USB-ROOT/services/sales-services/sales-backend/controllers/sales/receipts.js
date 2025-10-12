// controllers/sales/receipts.js
'use strict';

const axios = require('axios');
const db = require('../../models');
const {
  sequelize,
  SalesBill,
  SalesBillLine,
  SalesReceipt,
} = db;

// Config (can be overridden via env)
const INVENTORY_URL = process.env.INVENTORY_URL || 'http://inventory-backend:3340';
const SKIP_STOCK_CHECK = String(process.env.SALES_SKIP_STOCK_CHECK || '0') === '1';

const now = () => new Date();

// --- helpers ---------------------------------------------------------------

/** Recompute and persist bill.paid_amount and last_payment_mode. Returns {paid_amount, last_payment_mode}. */
async function syncPaymentSummary(bill, t) {
  const receipts = await SalesReceipt.findAll({
    where: { bill_id: bill.id },
    order: [['paid_at', 'DESC'], ['created_at', 'DESC']],
    transaction: t,
  });

  const paid_amount = receipts.reduce((s, r) => s + Number(r.amount || 0), 0);
  const last_payment_mode = receipts[0]?.payment_mode || null;

  bill.paid_amount = Math.round((paid_amount + Number.EPSILON) * 100) / 100;
  bill.last_payment_mode = last_payment_mode;

  await bill.save({ transaction: t });
  return { paid_amount: bill.paid_amount, last_payment_mode: bill.last_payment_mode };
}

/**
 * Optional stock re-check before accepting payment.
 * Implement your real call here (e.g., POST /api/inventory/check-and-allocate).
 * By default, this is a no-op if SALES_SKIP_STOCK_CHECK=1 (env).
 */
async function assertSufficientStockOrThrow(bill, t) {
  if (SKIP_STOCK_CHECK) return;

  // Minimal example: ensure at least one line exists; you can replace with a real API call.
  const lineCount = await SalesBillLine.count({ where: { bill_id: bill.id }, transaction: t });
  if (!lineCount) {
    const e = new Error('Cannot take payment: no item lines on this bill.');
    e.status = 400;
    throw e;
  }

  // Example (commented): call inventory service if you have an endpoint ready.
  // await axios.post(`${INVENTORY_URL}/api/stock/recheck`, { bill_id: bill.id }, { timeout: 5000 })
  //   .then(() => {})
  //   .catch((err) => {
  //     const e = new Error(`Stock check failed: ${err.response?.data?.message || err.message}`);
  //     e.status = 400;
  //     throw e;
  //   });
}

// --- controllers -----------------------------------------------------------

/**
 * POST /:id/receipts
 * Body: { payment_mode, amount, reference_no?, notes?, paid_at? }
 * - Blocks for quotation/cancelled.
 * - Re-checks stock (optional hook).
 * - Inserts receipt, syncs payment summary, auto-flips to PAID if covered.
 */
exports.addReceipt = async (req, res) => {
  const billId = req.params.id;
  const body = req.body || {};
  const userId = req.user?.id || null;

  const amount = Number(body.amount);
  const payment_mode = String(body.payment_mode || '').trim().toUpperCase();

  if (!payment_mode) return res.status(400).json({ message: 'payment_mode is required' });
  if (!Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ message: 'amount must be a positive number' });
  }

  await sequelize.transaction(async (t) => {
    // Lock bill during payment
    const bill = await SalesBill.findByPk(billId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!bill) throw Object.assign(new Error('Bill not found'), { status: 404 });

    if (bill.status === 'quotation') {
      throw Object.assign(new Error('Cannot take payment for a quotation. Make the bill first.'), { status: 400 });
    }
    if (bill.status === 'cancelled') {
      throw Object.assign(new Error('Cannot take payment for a cancelled bill.'), { status: 400 });
    }

    // Optional stock re-check before accepting money
    await assertSufficientStockOrThrow(bill, t);

    // Insert receipt
    const receipt = await SalesReceipt.create({
      bill_id: bill.id,
      payment_mode,
      amount,
      reference_no: body.reference_no ?? null,
      notes: body.notes ?? null,
      paid_at: body.paid_at ? new Date(body.paid_at) : now(),
      created_by_user_id: userId,
    }, { transaction: t });

    // Sync summary + possibly close the bill
    const { paid_amount } = await syncPaymentSummary(bill, t);

    if (paid_amount >= Number(bill.grand_total || 0)) {
      bill.status = 'paid';
      bill.paid_at = receipt.paid_at; // when fully covered (first time)
      await bill.save({ transaction: t });
    } else if (bill.status !== 'unpaid') {
      // If bill was paid then a smaller receipt got removed earlier and we're re-adding,
      // keep status logic consistent (should stay 'unpaid' until covered).
      bill.status = 'unpaid';
      await bill.save({ transaction: t });
    }

    res.status(201).json({ data: receipt, summary: { paid_amount: bill.paid_amount, status: bill.status } });
  })
  .catch(err => {
    const code = err.status || 500;
    res.status(code).json({ message: err.message || 'Failed to add receipt' });
  });
};


exports.listReceipts = async (req, res) => {
  const billId = req.params.id;
  const rows = await db.SalesReceipt.findAll({
    where: { bill_id: billId },
    order: [['date','ASC'], ['id','ASC']],
  });
  res.json({ data: rows });
};
/**
 * DELETE /:id/receipts/:rid
 * - By default, block deletion if bill is fully paid (policy-friendly).
 *   If you want to allow it, adjust the rule below as needed.
 * - After deletion, re-sync summary and flip status to UNPAID if needed.
 */
exports.removeReceipt = async (req, res) => {
  const billId = req.params.id;
  const rid = req.params.rid;

  await sequelize.transaction(async (t) => {
    const bill = await SalesBill.findByPk(billId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!bill) throw Object.assign(new Error('Bill not found'), { status: 404 });

    // Policy: do not allow deleting receipts on fully paid bills
    if (bill.status === 'paid') {
      throw Object.assign(new Error('Receipt cannot be deleted on a fully paid bill.'), { status: 400 });
    }

    const receipt = await SalesReceipt.findByPk(rid, { transaction: t, lock: t.LOCK.UPDATE });
    if (!receipt || receipt.bill_id !== Number(billId)) {
      throw Object.assign(new Error('Receipt not found for this bill'), { status: 404 });
    }

    await receipt.destroy({ transaction: t });

    // Recompute payment summary
    const { paid_amount } = await syncPaymentSummary(bill, t);

    // If status was paid (not possible due to guard) or becomes unpaid, ensure consistency
    if (paid_amount < Number(bill.grand_total || 0)) {
      bill.status = 'unpaid';
      bill.paid_at = null; // no longer fully paid
      await bill.save({ transaction: t });
    }

    res.json({ ok: true, summary: { paid_amount: bill.paid_amount, status: bill.status } });
  })
  .catch(err => {
    const code = err.status || 500;
    res.status(code).json({ message: err.message || 'Failed to remove receipt' });
  });
};