'use strict';

const { Op, fn, col, where, literal } = require('sequelize');
const db = require('../../models');
const {
  PurchaseOrder,        // assumes has: id, status, supplier_name, confirmed_at, required_by_date/eta?
  GrnHeader,            // statuses: Scheduled | In-Progress | Received | Cancelled
  ReceivingPoint,
  sequelize,
} = db;

// ---------- helpers ----------
const startOfDay = (d = new Date()) => {
  const x = new Date(d); x.setHours(0,0,0,0); return x;
};
const endOfDay = (d = new Date()) => {
  const x = new Date(d); x.setHours(23,59,59,999); return x;
};
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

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

// For “upcoming”, we consider POs that are CONFIRMED and not yet tied to a Received GRN
// If you keep an ETA/required date on PO, we can use that for calendar-ish view.
function dateFilter(view) {
  const today = new Date();
  const todayStart = startOfDay(today);
  const todayEnd   = endOfDay(today);
  const tomorrowStart = startOfDay(addDays(today, 1));
  const tomorrowEnd   = endOfDay(addDays(today, 1));
  const next7End      = endOfDay(addDays(today, 7));

  switch (view) {
    case 'today':
      return { from: todayStart, to: todayEnd };
    case 'tomorrow':
      return { from: tomorrowStart, to: tomorrowEnd };
    case 'upcoming7':
      return { from: todayStart, to: next7End }; // inclusive next 7 days
    default:
      return null;
  }
}

// ---------- METRICS ----------
/**
 * GET /grn-dashboard/metrics
 * Tiles: today, tomorrow, upcoming7, inProgress, receivedToday, cancelledToday
 */
exports.metrics = async (_req, res) => {
  const now = new Date();
  const t0 = startOfDay(now), t1 = endOfDay(now);
  const t2 = startOfDay(addDays(now, 1)), t3 = endOfDay(addDays(now, 1));
  const t7 = endOfDay(addDays(now, 7));

  // Count confirmed POs by date buckets (using confirmed_at or required_by_date if you prefer)
  // Here we use confirmed_at as arrival proxy (adjust to your ETA column if you have one).
  const [
    todayPOs, tomorrowPOs, upcomingPOs,
    inProgress, receivedToday, cancelledToday,
  ] = await Promise.all([
    PurchaseOrder.count({ where: { status: 'confirmed', confirmed_at: { [Op.between]: [t0, t1] } } }),
    PurchaseOrder.count({ where: { status: 'confirmed', confirmed_at: { [Op.between]: [t2, t3] } } }),
    PurchaseOrder.count({ where: { status: 'confirmed', confirmed_at: { [Op.lte]: t7, [Op.gte]: t0 } } }),
    GrnHeader.count({ where: { status: 'In-Progress' } }),
    GrnHeader.count({ where: { status: 'Received', received_at: { [Op.between]: [t0, t1] } } }),
    GrnHeader.count({ where: { status: 'Cancelled', updated_at: { [Op.between]: [t0, t1] } } }),
  ]);

  res.json({
    data: {
      toReceiveToday: todayPOs,
      toReceiveTomorrow: tomorrowPOs,
      upcoming7: upcomingPOs,
      inProgress,
      receivedToday,
      cancelledToday,
    },
  });
};

// ---------- LIST FEED ----------
/**
 * GET /grn-dashboard/list
 * Query:
 * - view: today | tomorrow | upcoming7 | inprogress | receivedToday | cancelledToday
 * - q: quick search on supplier/po number
 * - page, size
 *
 * Returns unified rows from POs & GRNs to drive the table.
 */
exports.list = async (req, res) => {
  const page = asInt(req.query.page, 1);
  const size = asInt(req.query.size, 20);
  const view = String(req.query.view || '').toLowerCase();
  const qpat = likeQ(req.query.q);

  // Two sources:
  //  A) Scheduled work (from confirmed POs, not yet received) → show as "Scheduled"
  //  B) Actual GRN headers (In-Progress / Received / Cancelled)

  // --- A) POs (Scheduled) ---
  const poWhere = { status: 'confirmed' };
  const df = dateFilter(view);
  if (df) poWhere.confirmed_at = { [Op.between]: [df.from, df.to] };

  if (['receivedtoday', 'cancelledtoday', 'inprogress'].includes(view)) {
    // These views come from GRN, not raw POs
    poWhere.id = { [Op.eq]: -1 }; // force empty
  }

  if (qpat) {
    poWhere[Op.or] = [
      where(fn('LOWER', col('supplier_name')), { [Op.like]: qpat.toLowerCase() }),
      where(fn('LOWER', col('po_number_code')), { [Op.like]: qpat.toLowerCase() }),
      where(fn('LOWER', col('local_purchase_po_number')), { [Op.like]: qpat.toLowerCase() }),
    ];
  }

  const poRows = await PurchaseOrder.findAll({
    where: poWhere,
    order: [['confirmed_at', 'DESC']],
    limit: size,
    offset: (page - 1) * size,
  });

  // --- B) GRNs (In-Progress / Received / Cancelled / also Scheduled created already) ---
  const grnWhere = {};
  if (view === 'inprogress') grnWhere.status = 'In-Progress';
  if (view === 'receivedtoday') {
    grnWhere.status = 'Received';
    grnWhere.received_at = { [Op.between]: [startOfDay(), endOfDay()] };
  }
  if (view === 'cancelledtoday') {
    grnWhere.status = 'Cancelled';
    grnWhere.updated_at = { [Op.between]: [startOfDay(), endOfDay()] };
  }
  if (df && !grnWhere.status) {
    // For calendar views, include GRNs whose started_at falls in the window
    grnWhere.started_at = { [Op.between]: [df.from, df.to] };
  }

  if (qpat) {
    // Join-free search via snapshot supplier_name stored on GRN header
    grnWhere[Op.or] = [
      where(fn('LOWER', col('supplier_name')), { [Op.like]: qpat.toLowerCase() }),
    ];
  }

  const grnRows = await GrnHeader.findAll({
    where: grnWhere,
    include: [
      { model: ReceivingPoint, as: 'dock', required: false, attributes: ['id', 'name'] },
      { model: ReceivingPoint, as: 'receiving_area', required: false, attributes: ['id', 'name'] },
    ],
    order: [['created_at', 'DESC']],
    limit: size,
    offset: (page - 1) * size,
  });

  // Normalize to a unified shape for the table view
  const mapPO = (po) => ({
    kind: 'PO',
    id: `po:${po.id}`,
    po_id: po.id,
    po_number: po.po_number_code || po.local_purchase_po_number || '—',
    supplier: po.supplier_name || '—',
    eta_or_time: po.confirmed_at,               // or required_by_date if you prefer
    status: 'Scheduled',
    dock_or_gate: null,
    started_at: null,
    actions: ['Start'],                         // UI can show Start GRN
  });

  const mapGRN = (g) => ({
    kind: 'GRN',
    id: `grn:${g.id}`,
    po_id: g.po_id,
    grn_id: g.id,
    po_number: g.po_number || '—',             // if you add a snapshot; else fetch from PO when showing
    supplier: g.supplier_name || '—',
    eta_or_time: g.started_at || g.created_at,
    status: g.status,
    dock_or_gate: g?.dock?.name || null,
    receiving_area: g?.receiving_area?.name || null,
    started_at: g.started_at,
    actions: g.status === 'In-Progress' ? ['Resume', 'Cancel'] :
             g.status === 'Received'    ? ['View', 'Print']   :
             g.status === 'Cancelled'   ? ['View']            : ['View'],
  });

  const data = [
    ...poRows.map(mapPO),
    ...grnRows.map(mapGRN),
  ];

  // NOTE: For total counts/pagination across merged sources, you can:
  //  - either paginate each independently (as here), or
  //  - run COUNTs separately and merge, or
  //  - store a materialized “worklist” view. For now we return the merged slice.
  res.json({
    page, size,
    data,
  });
};