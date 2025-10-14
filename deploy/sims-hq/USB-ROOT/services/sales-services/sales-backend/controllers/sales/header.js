// controllers/sales/header.js
'use strict';

const { Op, UniqueConstraintError } = require('sequelize');
const db = require('../../models');
const INV_PREFIX = process.env.INVOICE_PREFIX || 'INV-';
const INV_PAD    = Number(process.env.INVOICE_PAD || 6);
const INV_START  = Number(process.env.INVOICE_START || 3311);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const {
  sequelize,
  SalesBill,
  SalesBillLine,
  SalesBillCharge,
  SalesBillTaxBreakup,
  SalesReceipt,
} = db;

// Optional: tax module hook (soft fail if not present yet)
let Tax = null;
try { Tax = require('./tax'); } catch (_) { /* optional */ }

// ---------- helpers ----------

// simple series (replace with a real sequence service later)
function makeBillSeries(dt = new Date()) {
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const tail = String(dt.getTime()).slice(-6);
  return `SB-${yyyy}${mm}-${tail}`;
}

function computeSupply(company_state_code, customer_state_code) {
  const comp = (company_state_code || '').trim().toUpperCase();
  const cust = (customer_state_code || '').trim().toUpperCase();
  const supply_type = comp && cust && comp === cust ? 'INTRA' : 'INTER';
  const pos_state_code = cust || null;
  return { supply_type, pos_state_code };
}

async function softRecompute(billId, t) {
  if (Tax && typeof Tax.recomputeFor === 'function') {
    try { await Tax.recomputeFor(billId, t); } catch (_) { /* ignore */ }
  }
}
// Scope by company (optional), fresh read every attempt
async function nextInvoiceCandidate(companyId = null) {
  const [rows] = await sequelize.query(
    `SELECT MAX(CAST(SUBSTRING(invoice_number, :pos) AS UNSIGNED)) AS last
     FROM sales_bills
     WHERE invoice_number LIKE :pfx
       ${companyId == null ? '' : 'AND company_id = :cid'}
       AND invoice_number REGEXP :rx`, // only pure digits after prefix
    {
      // no transaction here → fresh view
      replacements: {
        pos: INV_PREFIX.length + 1,
        pfx: `${INV_PREFIX}%`,
        cid: companyId,
        rx: `^${INV_PREFIX.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}[0-9]+$`,
      },
    }
  );
  const last = Number(rows?.[0]?.last || 0);
  const base = Math.max(last, INV_START - 1) + 1;
  return INV_PREFIX + String(base).padStart(INV_PAD, '0');
}

async function createBillWithAutoInvoice(payload, t) {
  const MAX_TRIES = 10;
  let lastErr = null;
  for (let i = 1; i <= MAX_TRIES; i++) {
    // compute outside the tx snapshot
    const code = await nextInvoiceCandidate(payload.company_id ?? null);
    try {
      return await SalesBill.create({ ...payload, invoice_number: code }, { transaction: t });
    } catch (e) {
      const isUnique =
        (e instanceof UniqueConstraintError) ||
        String(e?.name || '').includes('UniqueConstraintError') ||
        String(e?.parent?.code || '').toLowerCase() === 'er_dup_entry';
      if (!isUnique) throw e;
      lastErr = e;
      await sleep(10 * i); // small backoff, then try again (fresh MAX next loop)
    }
  }
  const err = new Error('Failed to allocate invoice number. Please retry.');
  err.status = 409; err.cause = lastErr; throw err;
}


// ---------- LIST / VIEW / EXPORT ----------

/**
 * GET /api/sales-bills
 * Filters:
 *  - status, customer_id
 *  - from, to (bill_date)
 *  - q (search: invoice_number / bill_number_code / customer_name / customer_phone)
 *  - page, size
 *  - metrics=true → returns { total_value, total_count } for the filtered set
 */
exports.list = async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const size = Math.min(100, Math.max(1, parseInt(req.query.size || '20', 10)));

  const where = {};
  if (req.query.status) where.status = String(req.query.status).toLowerCase();
  if (req.query.customer_id) where.customer_id = req.query.customer_id;

  if (req.query.from || req.query.to) {
    where.bill_date = {};
    if (req.query.from) where.bill_date[Op.gte] = req.query.from;
    if (req.query.to)   where.bill_date[Op.lte] = req.query.to;
  }

  if (req.query.q) {
    const s = `%${req.query.q}%`;
    where[Op.or] = [
      { invoice_number:  { [Op.like]: s } },
      { bill_number_code:{ [Op.like]: s } },
      { customer_name:   { [Op.like]: s } },
      { customer_phone:  { [Op.like]: s } },
    ];
  }

  const { count, rows } = await SalesBill.findAndCountAll({
    where,
    order: [['created_at', 'DESC']],
    offset: (page - 1) * size,
    limit: size,
  });

  let metrics = undefined;
  if (String(req.query.metrics).toLowerCase() === 'true') {
    const total_value = await SalesBill.sum('grand_total', { where });
    metrics = { total_value: Number(total_value || 0), total_count: count };
  }

  res.json({ page, size, total: count, metrics, data: rows });
};

/**
 * GET /api/sales-bills/:id
 * ?include=lines,charges,receipts,tax
 */
exports.getOne = async (req, res) => {
  const id = req.params.id;
  const include = String(req.query.include || '')
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);

  const bill = await SalesBill.findByPk(id);
  if (!bill) return res.status(404).json({ message: 'Bill not found' });

  const [lines, charges, receipts, tax_breakup] = await Promise.all([
    include.includes('lines')
      ? SalesBillLine.findAll({ where: { bill_id: id }, order: [['line_no', 'ASC']] })
      : null,
    include.includes('charges')
      ? SalesBillCharge.findAll({ where: { bill_id: id }, order: [['sort_order', 'ASC']] })
      : null,
    include.includes('receipts')
      ? SalesReceipt.findAll({ where: { bill_id: id }, order: [['paid_at', 'ASC'], ['id', 'ASC']] })
      : null,
    (include.includes('tax') || include.includes('tax_breakup'))
      ? SalesBillTaxBreakup.findAll({
          where: { bill_id: id },
          order: [['rate', 'ASC'], ['component', 'ASC']],
        })
      : null,
  ]);

  const payload = bill.toJSON();
  if (lines)       payload.lines = lines;
  if (charges)     payload.charges = charges;
  if (receipts)    payload.receipts = receipts;
  if (tax_breakup) payload.tax_breakup = tax_breakup;

  res.json({ data: payload });
};

/** GET /api/sales-bills/export */
exports.exportList = async (_req, res) => {
  const rows = await SalesBill.findAll({ order: [['created_at', 'DESC']], limit: 10000 });
  res.json({ data: rows });
};

/** GET /api/sales-bills/:id/export */
exports.exportOne = async (req, res) => {
  const bill = await SalesBill.findByPk(req.params.id, {
    include: [
      { model: SalesBillLine,       as: 'lines' },
      { model: SalesBillCharge,     as: 'charges' },
      { model: SalesBillTaxBreakup, as: 'tax_breakup' },
      { model: SalesReceipt,        as: 'receipts' },
    ],
  });
  if (!bill) return res.status(404).json({ message: 'Bill not found' });
  res.json({ data: bill });
};

// ---------- CREATE / UPDATE / DELETE ----------

/**
 * POST /api/sales-bills
 * Accepts invoice_number, customer_email, bill_to_* and ship_to_* snapshots.
 */
exports.create = async (req, res) => {
  const userId = req.user?.id || 0;
  const { supply_type, pos_state_code } = computeSupply(
    req.body.company_state_code, req.body.customer_state_code
  );

  const initialStatus = ['quotation', 'unpaid'].includes(String(req.body.status || '').toLowerCase())
    ? String(req.body.status).toLowerCase()
    : 'quotation';

  const payload = {
    status: initialStatus,
    bill_number_code: null,
    bill_date: req.body.bill_date || new Date(),
    paid_at: null,

    // customer/company snapshots…
    customer_id: req.body.customer_id ?? null,
    customer_branch_id: req.body.customer_branch_id ?? null,
    customer_name: req.body.customer_name || null,
    customer_gstin: req.body.customer_gstin || null,
    customer_state: req.body.customer_state || null,
    customer_state_code: req.body.customer_state_code || null,
    customer_phone: req.body.customer_phone || null,
    customer_email: req.body.customer_email || null,

    company_id: req.body.company_id ?? null,
    company_name: req.body.company_name || null,
    company_gstin: req.body.company_gstin || null,
    company_state: req.body.company_state || null,
    company_state_code: req.body.company_state_code || null,
    company_address: req.body.company_address || null,

    bill_to_street: req.body.bill_to_street || null,
    bill_to_city: req.body.bill_to_city || null,
    bill_to_state: req.body.bill_to_state || null,
    bill_to_postal_code: req.body.bill_to_postal_code || null,
    bill_to_country: req.body.bill_to_country || null,

    ship_to_street: req.body.ship_to_street || null,
    ship_to_city: req.body.ship_to_city || null,
    ship_to_state: req.body.ship_to_state || null,
    ship_to_postal_code: req.body.ship_to_postal_code || null,
    ship_to_country: req.body.ship_to_country || null,

    pos_state_code, supply_type,

    bill_discount_scope: req.body.bill_discount_scope ?? null,
    bill_discount_type:  req.body.bill_discount_type  ?? 'NONE',
    bill_discount_value: req.body.bill_discount_value ?? 0,
    bill_discount_amount:req.body.bill_discount_amount?? 0,
    auto_round_off: !!req.body.auto_round_off,
    round_off: req.body.round_off ?? 0,

    items_subtotal: 0, items_tax: 0,
    charges_subtotal: 0, charges_tax: 0,
    taxable_total: 0, tax_total: 0,
    total_before_round: 0, grand_total: 0,

    paid_amount: 0, last_payment_mode: null,

    created_by_user_id: userId,
    updated_by_user_id: userId,
    // NOTE: invoice_number will be injected by createBillWithAutoInvoice
  };

  // keep your bill_number_code for status 'unpaid' if you want
  if (payload.status === 'unpaid') {
    payload.bill_number_code = makeBillSeries();
  }

  await sequelize.transaction(async (t) => {
    const bill = await createBillWithAutoInvoice(payload, t);
    res.status(201).json(bill);
  });
};
/**
 * PUT /api/sales-bills/:id
 * Editable when status in ['quotation','unpaid'].
 * Now allows invoice_number, customer_email, bill_to_* and ship_to_* updates.
 */
exports.update = async (req, res) => {
  const id = req.params.id;
  const userId = req.user?.id || 0;

  await sequelize.transaction(async (t) => {
    const bill = await SalesBill.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!bill) throw Object.assign(new Error('Bill not found'), { status: 404 });
    if (!['quotation', 'unpaid'].includes(bill.status)) {
      throw Object.assign(new Error('Only QUOTATION or UNPAID bills can be updated'), { status: 400 });
    }

    const editable = [
      'bill_date',
      'customer_id','customer_branch_id','customer_name','customer_gstin','customer_state',
      'customer_state_code','customer_phone','customer_email',
      'company_id','company_name','company_gstin','company_state','company_state_code','company_address',
      'bill_to_street','bill_to_city','bill_to_state','bill_to_postal_code','bill_to_country',
      'ship_to_street','ship_to_city','ship_to_state','ship_to_postal_code','ship_to_country',
      'bill_discount_scope','bill_discount_type','bill_discount_value','bill_discount_amount',
      'auto_round_off','round_off',
    ];
    for (const f of editable) {
      if (Object.prototype.hasOwnProperty.call(req.body, f)) {
        bill[f] = req.body[f];
      }
    }

    // status transition (quotation -> unpaid)
    if (req.body.status && String(req.body.status).toLowerCase() !== bill.status) {
      const next = String(req.body.status).toLowerCase();
      if (bill.status === 'quotation' && next === 'unpaid') {
        bill.status = 'unpaid';
        if (!bill.bill_number_code) {
          bill.bill_number_code = makeBillSeries();
        }
      } else {
        throw Object.assign(new Error('Invalid status transition'), { status: 400 });
      }
    }

    // Recompute GST context if state codes are present/changed
    const { supply_type, pos_state_code } =
      computeSupply(bill.company_state_code, bill.customer_state_code);
    bill.supply_type    = supply_type;
    bill.pos_state_code = pos_state_code;

    bill.updated_by_user_id = userId;

    try {
      await bill.save({ transaction: t });
    } catch (e) {
      if (e instanceof UniqueConstraintError) {
        throw Object.assign(new Error('Invoice number already exists for this company.'), { status: 409 });
      }
      throw e;
    }

    await softRecompute(bill.id, t);

    res.json(bill);
  });
};



/**
 * DELETE /api/sales-bills/:id
 * Only when status = 'quotation'.
 */
exports.remove = async (req, res) => {
  await sequelize.transaction(async (t) => {
    const bill = await SalesBill.findByPk(req.params.id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!bill) throw Object.assign(new Error('Bill not found'), { status: 404 });
    if (bill.status !== 'quotation') {
      throw Object.assign(new Error('Only QUOTATION bills can be deleted'), { status: 400 });
    }

    await SalesBillLine.destroy({ where: { bill_id: bill.id }, transaction: t });
    await SalesBillCharge.destroy({ where: { bill_id: bill.id }, transaction: t });
    await SalesBillTaxBreakup.destroy({ where: { bill_id: bill.id }, transaction: t });
    await SalesReceipt.destroy({ where: { bill_id: bill.id }, transaction: t });
    await bill.destroy({ transaction: t });

    res.json({ ok: true });
  });

};

/**
 * GET /api/sales-bills/metrics/paid
 * Returns totals & counts for:
 *  - total (all time, status=paid)
 *  - today (paid_at within local day)
 *  - month (paid_at within current calendar month)
 */
exports.metricsPaid = async (req, res) => {
  try {
    const base = { status: 'paid' };

    const now = new Date();
    const startOfToday = new Date(now); startOfToday.setHours(0,0,0,0);
    const startOfTomorrow = new Date(startOfToday); startOfTomorrow.setDate(startOfToday.getDate() + 1);

    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    // TOTAL (all-time)
    const [total_value_raw, total_count] = await Promise.all([
      SalesBill.sum('grand_total', { where: base }),
      SalesBill.count({ where: base }),
    ]);

    // TODAY (by paid_at)
    const todayWhere = {
      ...base,
      paid_at: { [Op.gte]: startOfToday, [Op.lt]: startOfTomorrow },
    };
    const [today_value_raw, today_count] = await Promise.all([
      SalesBill.sum('grand_total', { where: todayWhere }),
      SalesBill.count({ where: todayWhere }),
    ]);

    // THIS MONTH (by paid_at)
    const monthWhere = {
      ...base,
      paid_at: { [Op.gte]: startOfMonth, [Op.lt]: startOfNextMonth },
    };
    const [month_value_raw, month_count] = await Promise.all([
      SalesBill.sum('grand_total', { where: monthWhere }),
      SalesBill.count({ where: monthWhere }),
    ]);

    const safeNum = (x) => Number(x || 0);

    res.json({
      ok: true,
      total:  { value: safeNum(total_value_raw),  count: total_count },
      today:  { value: safeNum(today_value_raw),  count: today_count },
      month:  { value: safeNum(month_value_raw),  count: month_count },
    });
  } catch (e) {
    console.error('sales.metricsPaid error:', e);
    res.status(500).json({ ok: false, message: 'Internal server error' });
  }
};

// ───────── NEW: GET /api/sales-bills/metrics/paid-series ─────────
exports.metricsPaidSeries = async (req, res) => {
  const base = { status: 'paid' };

  const now = new Date();
  const startOfToday = new Date(now); startOfToday.setHours(0,0,0,0);
  const startOfTomorrow = new Date(startOfToday); startOfTomorrow.setDate(startOfToday.getDate() + 1);

  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const safeNum = (x) => Number(x || 0);

  // ── TODAY: group by hour(0..23)
  const todayRows = await SalesBill.findAll({
    where: {
      ...base,
      paid_at: { [Op.gte]: startOfToday, [Op.lt]: startOfTomorrow },
    },
    attributes: [
      [sequelize.fn('HOUR', sequelize.col('paid_at')), 'h'],
      [sequelize.fn('SUM', sequelize.col('grand_total')), 'sum'],
    ],
    group: ['h'],
    raw: true,
  });

  const todayMap = new Map(todayRows.map(r => [Number(r.h), safeNum(r.sum)]));
  const todayLabels = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));
  const todayValues = todayLabels.map((_, h) => todayMap.get(h) || 0);

  // ── MONTH: group by date
  const monthRows = await SalesBill.findAll({
    where: {
      ...base,
      paid_at: { [Op.gte]: startOfMonth, [Op.lt]: startOfNextMonth },
    },
    attributes: [
      [sequelize.fn('DATE', sequelize.col('paid_at')), 'd'],
      [sequelize.fn('SUM', sequelize.col('grand_total')), 'sum'],
    ],
    group: ['d'],
    raw: true,
  });

  // build day buckets 1..N
  const lastDay = new Date(startOfNextMonth - 1).getDate();
  const monthMap = new Map(
    monthRows.map(r => [new Date(r.d).getDate(), safeNum(r.sum)])
  );
  const monthLabels = Array.from({ length: lastDay }, (_, i) => String(i + 1).padStart(2, '0'));
  const monthValues = monthLabels.map((_, i) => monthMap.get(i + 1) || 0);

  res.json({
    ok: true,
    today: { labels: todayLabels, values: todayValues },
    month: { labels: monthLabels, values: monthValues },
  });
};


