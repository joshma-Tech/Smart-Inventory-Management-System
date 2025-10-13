'use strict';

const { Sequelize, InventoryLedger } = require('../models');
const { Op } = Sequelize;

const asDec = (v) => Number.parseFloat(v || 0) || 0;
const asBool = (v) => ['1','true','yes','y'].includes(String(v ?? '').toLowerCase());
const asArr  = (v) => (Array.isArray(v) ? v : String(v || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean));

/** Build WHERE from query params */
function buildWhere(qs) {
  const where = {};

// Date range — only apply if the client provided one
if (qs.date_from || qs.date_to) {
  const from = qs.date_from ? new Date(`${qs.date_from}T00:00:00`) : new Date(0); // epoch start
  const to   = qs.date_to   ? new Date(`${qs.date_to}T23:59:59`)   : new Date();  // now
  where.createdAt = { [Op.between]: [from, to] };
}
  // Movement filter
  if (qs.movement) {
    const list = asArr(qs.movement).map(s => s.toUpperCase()).filter(s => ['IN','OUT','TRANSFER'].includes(s));
    if (list.length) where.movement_type = { [Op.in]: list };
  }

  // Reason filter
  if (qs.reason) {
    
    const list = asArr(qs.reason).map(s => s.toUpperCase());
    if (list.length) where.reason_code = { [Op.in]: list };
  }

  // Status filter
  if (qs.status) {
    const list = asArr(qs.status).map(s => s.toUpperCase()).filter(s => ['NORMAL','DAMAGED','DEAD'].includes(s));
    if (list.length) where.status_flag = { [Op.in]: list };
  }

  // Product / variant
  if (qs.product_id) where.product_id = qs.product_id;
  if ('variant_id' in qs) where.variant_id = (qs.variant_id === '' || String(qs.variant_id).toLowerCase() === 'null') ? null : qs.variant_id;

  // Location filters
  if (qs.from_location_id) where.from_location_id = qs.from_location_id;
  if (qs.to_location_id)   where.to_location_id   = qs.to_location_id;

  // Either side location_id
  if (qs.location_id) {
    where[Op.or] = [
      { from_location_id: qs.location_id },
      { to_location_id: qs.location_id },
    ];
  }

  // External only (= OUT to null)
  if (asBool(qs.external_only)) {
    where.movement_type = 'OUT';
    where.to_location_id = { [Op.is]: null };
  }

  // Ref filters
  if (qs.ref_type) where.ref_type = String(qs.ref_type).toUpperCase();
  if (qs.ref_id)   where.ref_id   = qs.ref_id;

  // Text search (note/id/idempotency_key)
  if (qs.q) {
    const s = `%${qs.q}%`;
    where[Op.or] = [
      ...(where[Op.or] || []),
      { note: { [Op.like]: s } },
      { idempotency_key: { [Op.like]: s } },
      // allow numeric id search
      ...(Number.isFinite(Number(qs.q)) ? [{ id: Number(qs.q) }] : []),
    ];
  }

  return where;
}

/** GET /inventory/ledger  (list) */
exports.list = async (req, res, next) => {
  try {
    const where = buildWhere(req.query);
    const limit  = Math.min(Math.max(parseInt(req.query.limit || '200', 10), 1), 500);
    const offset = Math.max(parseInt(req.query.offset || '0', 10), 0);

    const orderBy = String(req.query.order_by || 'createdAt').replace(/[^a-zA-Z_]/g,'');
    const dir     = String(req.query.order_dir || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // fetch page + total concurrently
    const [rows, total] = await Promise.all([
      InventoryLedger.findAll({
        where,
        order: [[orderBy, dir], ['id','DESC']],
        limit,
        offset,
      }),
      InventoryLedger.count({ where }),
    ]);

    res.json({ ok: true, rows, total, limit, offset }); // <-- total, not page length
  } catch (err) {
    next(err);
  }
};

/** GET /inventory/ledger/summary  (KPIs for current filter) */
exports.summary = async (req, res, next) => {
  try {
    const where = buildWhere(req.query);

    // Clone with movement guards
    const whereIN  = { ...where, movement_type: 'IN' };
    const whereOUT = { ...where, movement_type: 'OUT' };
    const whereTX  = { ...where, movement_type: 'TRANSFER' };

    const [inSum, outSum, txCount, totalRows] = await Promise.all([
      InventoryLedger.sum('qty_signed_nos', { where: whereIN }),
      InventoryLedger.sum('qty_signed_nos', { where: whereOUT }),
      InventoryLedger.count({ where: whereTX }),
      InventoryLedger.count({ where }),
    ]);

    const IN  = asDec(inSum);
    const OUT = Math.abs(asDec(outSum)); // OUT is stored negative for qty_signed_nos, treat as positive for KPI
    const NET = IN - OUT;

    res.json({
      ok: true,
      kpis: {
        in_qty: IN,
        out_qty: OUT,
        transfers: txCount,
        net_qty: NET,
        rows: totalRows,
      },
    });
  } catch (err) {
    next(err);
  }
};

/** GET /inventory/ledger/export  (CSV) */
exports.exportCSV = async (req, res, next) => {
  try {
    const where = buildWhere(req.query);
    const rows = await InventoryLedger.findAll({
      where,
      order: [['createdAt', 'DESC'], ['id','DESC']],
      limit: 10000, // cap for safety
    });

    const header = [
      'id','createdAt','movement_type','reason_code','status_flag',
      'product_id','variant_id','qty_nos','from_location_id','to_location_id',
      'ref_type','ref_id','putaway_batch_id','user_id','note'
    ];
    const csv = [header.join(',')];

    for (const r of rows) {
      csv.push([
        r.id,
        r.createdAt?.toISOString?.() || '',
        r.movement_type || '',
        r.reason_code || '',
        r.status_flag || '',
        r.product_id,
        r.variant_id ?? '',
        Math.abs(asDec(r.qty_signed_nos)),   // present as positive
        r.from_location_id ?? '',
        r.to_location_id ?? '',
        r.ref_type || '',
        r.ref_id ?? '',
        r.putaway_batch_id ?? '',
        r.user_id ?? '',
        String(r.note || '').replace(/[\r\n,]+/g, ' ').slice(0, 300),
      ].join(','));
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="inventory-ledger.csv"');
    res.send(csv.join('\n'));
  } catch (err) {
    next(err);
  }
};

/** GET /inventory/ledger/:id  */
exports.getById = async (req, res, next) => {
  try {
    const row = await InventoryLedger.findByPk(req.params.id);
    if (!row) return res.status(404).json({ ok: false, error: 'Not found' });
    res.json({ ok: true, row });
  } catch (err) {
    next(err);
  }
};