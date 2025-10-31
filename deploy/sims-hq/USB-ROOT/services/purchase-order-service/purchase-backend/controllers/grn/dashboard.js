// controllers/grn/dashboard.js
'use strict';

 const { Op, fn, col, where, literal } = require('sequelize');
const db = require('../../models');

// Models (handle name variations) + sequelize
const { GrnHeader, ReceivingPoint, sequelize } = db;
const PurchaseOrder =
  db.PurchaseOrder || db.PurchaseOrders || db.purchaseOrders; // pick the one that exists

/* ---------- date helpers (DATEONLY-safe) ---------- */
const pad = (n) => String(n).padStart(2, '0');
const isoDay = (d) => {
  const x = new Date(d);
  // return LOCAL YYYY-MM-DD (avoid UTC shift)
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};

function dayRange(view) {
  const today = new Date();
  const t0 = isoDay(today);
  const t1 = isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
  const t7 = isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7));

  switch (String(view).toLowerCase()) {
    case 'today':       return { from: t0, to: t0 };
    case 'tomorrow':    return { from: t1, to: t1 };
    case 'upcoming':
    case 'upcoming7':   return { from: t0, to: t7 };
    default:          return null;
  }
}

// for GRN date ranges (these are DATETIME columns)
const startOfDay = (d = new Date()) => { const x = new Date(d); x.setHours(0,0,0,0); return x; };
const endOfDay   = (d = new Date()) => { const x = new Date(d); x.setHours(23,59,59,999); return x; };
const addDays    = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

/* ---------- small utils ---------- */
const asInt = (v, def = 20, min = 1, max = 100) => {
  const n = parseInt(v, 10);
  if (!Number.isFinite(n)) return def;
  return Math.min(Math.max(n, min), max);
};
function likeQ(q) {
  const s = String(q || '').trim();
  if (!s) return null;
  const pat = `%${s.replace(/%/g, '\\%').replace(/_/g, '\\_')}%`;
  return pat;
}

/* ---------- METRICS ---------- */
/**
 * GET /grn/dashboard/metrics
 */
exports.metrics = async (_req, res) => {
  const now = new Date();
  const today = { from: isoDay(now), to: isoDay(now) };
  const tomorrow = { from: isoDay(addDays(now, 1)), to: isoDay(addDays(now, 1)) };
  const upcoming7 = { from: isoDay(now), to: isoDay(addDays(now, 7)) };

  // Include confirmed POs where required_by_date is in [from..to],
  // OR (required_by_date IS NULL AND confirmed_at falls within that day range)
  const poBucket = ({ from, to }) => ({
    status: 'confirmed',
    [Op.or]: [
      { required_by_date: { [Op.between]: [from, to] } }, // DATEONLY
      {
        [Op.and]: [
          { required_by_date: null },
          sequelize.where(fn('DATE', col('confirmed_at')), { [Op.between]: [from, to] }),
        ],
      },
    ],
  });

  const t0 = startOfDay(now), t1 = endOfDay(now);

  const [
    todayPOs, tomorrowPOs, upcomingPOs,
    inProgress, receivedToday, cancelledToday,
  ] = await Promise.all([
    PurchaseOrder.count({ where: poBucket(today) }),
    PurchaseOrder.count({ where: poBucket(tomorrow) }),
    PurchaseOrder.count({ where: poBucket(upcoming7) }),
     GrnHeader.count({ where: { status: { [Op.in]: ['In-Progress', 'In Progress'] } } }),
    GrnHeader.count({ where: { status: 'Received', received_at: { [Op.between]: [t0, t1] } } }),
    // prefer cancelled_at over updated_at so unrelated edits don't inflate the metric
   GrnHeader.count({ where: { status: 'Cancelled', cancelled_at: { [Op.between]: [t0, t1] }} }),
  ]);

  res.json({
    data: {
      toReceiveToday: todayPOs,
      toReceiveTomorrow: tomorrowPOs,
      upcoming7: upcomingPOs,
      inProgress,
      receivedToday,
      cancelledToday,
      // snake_case for current UI
      to_receive_today: todayPOs,
      to_receive_tomorrow: tomorrowPOs,
      upcoming_7d: upcomingPOs,
      in_progress: inProgress,
      received_today: receivedToday,
      cancelled_today: cancelledToday,
    },
  });
};

/* ---------- LIST FEED ---------- */
/**
 * GET /grn/dashboard/list
 * ?view=today|tomorrow|upcoming7|inprogress|receivedToday|cancelledToday
 * ?q=...  ?page=1  ?size=20
 */
exports.list = async (req, res) => {
  const page = asInt(req.query.page, 1);
  const size = asInt(req.query.size, 20);
  const view = String(req.query.view || '').toLowerCase();
  const qpat = likeQ(req.query.q);

  // --- A) POs (Confirmed) ---
  const poWhere = { status: 'confirmed' };
  const dr = dayRange(view);

  if (dr) {
    // DATEONLY safe + fallback to confirmed_at if required_by_date is NULL
    poWhere[Op.or] = [
      { required_by_date: { [Op.between]: [dr.from, dr.to] } },
      {
        [Op.and]: [
          { required_by_date: null },
          sequelize.where(fn('DATE', col('confirmed_at')), { [Op.between]: [dr.from, dr.to] }),
        ],
      },
    ];
  }

  if (['receivedtoday', 'cancelledtoday', 'inprogress'].includes(view)) {
    // these views come from GRN, not raw POs
    poWhere.id = { [Op.eq]: -1 };
  }

  if (qpat) {
    poWhere[Op.or] = [
      ...(poWhere[Op.or] || []),
      where(fn('LOWER', col('supplier_name')), { [Op.like]: qpat.toLowerCase() }),
      where(fn('LOWER', col('po_number_code')), { [Op.like]: qpat.toLowerCase() }),
      where(fn('LOWER', col('local_purchase_po_number')), { [Op.like]: qpat.toLowerCase() }),
    ];
  }

  const poRows = await PurchaseOrder.findAll({
    where: poWhere,
    order: [
 // DATEONLY first, then fallback to DATE(confirmed_at)
      [sequelize.literal('COALESCE(required_by_date, DATE(confirmed_at))'), 'ASC'],
    ],
    limit: size,
    offset: (page - 1) * size,
  });

  // --- B) GRNs ---
  const grnWhere = {};
   if (view === 'inprogress') grnWhere.status = { [Op.in]: ['In-Progress', 'In Progress'] };
  if (view === 'receivedtoday') {
    grnWhere.status = 'Received';
    grnWhere.received_at = { [Op.between]: [startOfDay(), endOfDay()] };
  }
  if (view === 'cancelledtoday') {
    grnWhere.status = 'Cancelled';
    grnWhere.cancelled_at = { [Op.between]: [startOfDay(), endOfDay()] };
  }
  if (dr && !grnWhere.status) {
    // calendar-ish views → include GRNs that started in the window
    grnWhere.started_at = { [Op.between]: [new Date(dr.from), endOfDay(new Date(dr.to))] };
  }
  if (qpat) {
    grnWhere[Op.or] = [
      where(fn('LOWER', col('supplier_name')), { [Op.like]: qpat.toLowerCase() }),
    ];
  }

  const grnRows = await GrnHeader.findAll({
    where: grnWhere,
    include: [
      { model: ReceivingPoint, as: 'dock_gate', required: false, attributes: ['id', 'name'] },
      { model: ReceivingPoint, as: 'receiving_area', required: false, attributes: ['id', 'name'] },
    ],
    order: [['created_at', 'DESC']],
    limit: size,
    offset: (page - 1) * size,
  });

  // Normalize for UI
  const mapPO = (po) => ({
    kind: 'PO',
    id: `po:${po.id}`,
    po_id: po.id,
    po_number: po.po_number_code || po.local_purchase_po_number || '—',
    supplier: po.supplier_name || '—',
    eta_time: po.required_by_date || (po.confirmed_at ? isoDay(po.confirmed_at) : null),
    status: 'Confirmed',
    dock_or_gate: null,
    started_at: null,
    actions: ['Start'],
  });

  const mapGRN = (g) => ({
    kind: 'GRN',
    id: `grn:${g.id}`,
    po_id: g.po_id,
    grn_id: g.id,
    po_number: g.po_number || '—',
    supplier: g.supplier_name || '—',
    eta_time: g.started_at || g.created_at,
    status: g.status,
    dock_or_gate: g?.dock_gate?.name || null,
    receiving_area: g?.receiving_area?.name || null,
    started_at: g.started_at,
    actions: g.status === 'In-Progress' ? ['Resume', 'Cancel']
      : g.status === 'Received'        ? ['View', 'Print']
      : g.status === 'Cancelled'       ? ['View']
                                       : ['View'],
  });

  const data = [...poRows.map(mapPO), ...grnRows.map(mapGRN)];
  res.json({ page, size, data });
};

// append at end of file
const startOfMonth = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), 1);
const startOfNextMonth = (d = new Date()) => new Date(d.getFullYear(), d.getMonth() + 1, 1);

const poTable =
  (typeof PurchaseOrder.getTableName === 'function'
    ? PurchaseOrder.getTableName()
    : (PurchaseOrder.tableName || 'purchase_orders'));

exports.metricsReceived = async (_req, res) => {
  try {
    const now = new Date();
    const t0 = startOfDay(now), t1 = endOfDay(now);
    const m0 = startOfMonth(now), m1 = startOfNextMonth(now);

    const [received_today, received_month] = await Promise.all([
      GrnHeader.count({ where: { status: 'Received', received_at: { [Op.between]: [t0, t1] } } }),
      GrnHeader.count({ where: { status: 'Received', received_at: { [Op.gte]: m0, [Op.lt]: m1 } } }),
    ]);

    const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const d7 = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
    const pad2 = (n) => String(n).padStart(2, '0');
    const iso = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    const d0s = iso(d0), d7s = iso(d7);

    const upcoming_7d = await PurchaseOrder.count({
      where: {
        status: 'confirmed',
        [Op.or]: [
          { required_by_date: { [Op.between]: [d0s, d7s] } },
          {
            [Op.and]: [
              { required_by_date: null },
              literal(`DATE(confirmed_at) BETWEEN '${d0s}' AND '${d7s}'`),
            ],
          },
        ],
      
        [Op.and]: [
          literal(`NOT EXISTS (
            SELECT 1 FROM grn_headers gh
            WHERE gh.po_id = PurchaseOrder.id
              AND gh.status = 'Received'
          )`),
        ],
      },
    });

    res.json({ ok: true, received_today, received_month, upcoming_7d });
  } catch (e) {
    res.status(500).json({ ok: false, message: 'Internal server error' });
  }
};

exports.seriesReceived = async (_req, res) => {
  try {
    const now = new Date();
    const m0 = startOfMonth(now), m1 = startOfNextMonth(now);

    const rows = await GrnHeader.findAll({
      attributes: [
        [fn('DATE', col('received_at')), 'd'],
        [fn('COUNT', literal('*')), 'c'],
      ],
      where: { status: 'Received', received_at: { [Op.gte]: m0, [Op.lt]: m1 } },
      group: [fn('DATE', col('received_at'))],
      order: [[fn('DATE', col('received_at')), 'ASC']],
      raw: true,
    });

    const byDay = new Map(rows.map(r => [String(r.d), Number(r.c) || 0]));
    const pad2 = (n) => String(n).padStart(2, '0');
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const labels = Array.from({ length: daysInMonth }, (_, i) => pad2(i + 1));
    const yyyy = now.getFullYear(), mm = pad2(now.getMonth() + 1);
    const values = labels.map(dd => byDay.get(`${yyyy}-${mm}-${dd}`) || 0);

    res.json({ ok: true, month: { labels, values } });
  } catch (e) {
    res.status(500).json({ ok: false, message: 'Internal server error' });
  }
};