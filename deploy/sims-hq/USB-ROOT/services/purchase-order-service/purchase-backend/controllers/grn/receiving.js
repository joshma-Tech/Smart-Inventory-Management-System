// controllers/grn/receiving.js
'use strict';
const { toNum, clamp } = require('./utils');   // not ../utils
const { Op } = require('sequelize');
const db = require('../../models');
const {
  sequelize,
  GrnHeader,
  GrnLine,
  ReceivingPoint,
  StockInReceiving,
} = db;

const now = () => new Date();
const asBool = (v) => (typeof v === 'boolean' ? v : (typeof v === 'string' ? ['1','true','yes','on'].includes(v.toLowerCase()) : !!v));


const clean = (s) => String(s || '').trim();

// id or name → receiving_points.id (find-or-create)
async function ensureReceivingPoint(org_id, nameOrId, t) {
  if (!nameOrId) return null;
  const maybeId = Number(nameOrId);
  if (Number.isFinite(maybeId)) {
    const row = await ReceivingPoint.findByPk(maybeId, { transaction: t });
    return row ? row.id : null;
  }
  const name = clean(nameOrId);
  if (!name) return null;
  const [row] = await ReceivingPoint.findOrCreate({
    where: { org_id: org_id || null, name },
    defaults: { org_id: org_id || null, name, is_active: 1 },
    transaction: t,
  });
  return row.id;
}


// controllers/grn/receiving.js
exports.getOne = async (req, res) => {
  const id = Number(req.params.id || 0);
  const row = await StockInReceiving.findByPk(id, {
    include: [
      { model: GrnLine, as: 'grn_line', include: [{ model: GrnHeader, as: 'grn' }] },
      { model: ReceivingPoint, as: 'location_area' },
  
    ],
  });
  if (!row) return res.status(404).json({ message: 'Receiving stock not found' });
  res.json({ data: row });
};
/**
 * GET /grn/receiving
 * Query params: item_id?, status?, area_id?, grn_id?, q? (rack/position contains)
 * Pagination: page, size
 */
exports.list = async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const size = Math.min(100, Math.max(1, parseInt(req.query.size || '20', 10)));

  // controllers/grn/receiving.js  (inside exports.list)
const where = {};
if (req.query.item_id) where.item_id = Number(req.query.item_id);
if (req.query.status) {
  const st = String(req.query.status).trim();
  if (st.toLowerCase() === 'rejected') {
    where.status = { [Op.in]: ['Blocked', 'Damaged'] };
  } else {
    where.status = st;
  }
}
if (req.query.area_id) where.location_area_id = Number(req.query.area_id);


  // date range on created_at (inclusive)
  const df = String(req.query.date_from || '').trim();
  const dt = String(req.query.date_to || '').trim();
  if (df || dt) {
    const start = df ? new Date(`${df}T00:00:00.000Z`) : new Date('1970-01-01T00:00:00.000Z');
    const end   = dt ? new Date(`${dt}T23:59:59.999Z`) : new Date('2999-12-31T23:59:59.999Z');
    where.created_at = { [Op.between]: [start, end] };
  }





const include = [
  {
    model: GrnLine,
    as: 'grn_line',
    include: [{ model: GrnHeader, as: 'grn' }],
    required: !!req.query.grn_id,              // only inner-join if filtering by GRN
    where: req.query.grn_id ? { grn_id: Number(req.query.grn_id) } : undefined,
  },
  { model: ReceivingPoint, as: 'location_area' },
];

// free-text filter: match rack_no / position_no
const q = String(req.query.q || '').trim();
const nameFilter = q
  ? {
      [Op.or]: [
        { rack_no:     { [Op.like]: `%${q}%` } },
        { position_no: { [Op.like]: `%${q}%` } },
      ],
    }
  : null;
const { count, rows } = await StockInReceiving.findAndCountAll({
  where: nameFilter ? { ...where, ...nameFilter } : where,
  include,
  order: [['created_at', 'DESC']],
  offset: (page - 1) * size,
  limit: size,
  subQuery: false, // helps Sequelize produce the correct SQL with include where
});
  res.json({ page, size, total: count, data: rows });
};

/**
 * POST /grn/:id/receiving/create-from-grn
 * Idempotently create StockInReceiving rows from GRN lines' accepted_qty.
 * Body (optional): default_area, default_rack_no, default_position_no
 */
/**
 * POST /grn/:id/receiving/create-from-grn
 * Idempotently create StockInReceiving rows from GRN lines' accepted/rejected qty.
 * Body (optional):
 *  - default_area, default_rack_no, default_position_no
 *  - reject_area, reject_rack_no, reject_position_no, reject_status ('Blocked'|'Damaged')
 *  - override_location (bool)
 */
exports.createFromGrn = async (req, res) => {
  const grnId = Number(req.params.id || req.params.grnId || req.params.grn_id || 0);
  const orgId = req.user?.org_id || null;
  const body  = req.body || {};

  await sequelize.transaction(async (t) => {
    const header = await GrnHeader.findByPk(grnId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!header) return res.status(404).json({ message: 'GRN not found' });
    if (String(header.status) !== 'Received') {
      return res.status(400).json({ message: 'GRN must be Received before creating receiving stock' });
    }

    const lines = await GrnLine.findAll({ where: { grn_id: header.id }, transaction: t });
    if (!lines.length) return res.status(400).json({ message: 'No lines found in GRN' });

    // Defaults for ACCEPTED location
    const default_area_id = await ensureReceivingPoint(orgId, body.default_area, t);
    const rack            = clean(body.default_rack_no);
    const pos             = clean(body.default_position_no);
    const override        = asBool(body.override_location);

    // Defaults for REJECTED location
    const reject_area_id  = await ensureReceivingPoint(orgId, body.reject_area, t);
    const rejectRack      = clean(body.reject_rack_no);
    const rejectPos       = clean(body.reject_position_no);
    const rejectStatus    = ['Damaged', 'Blocked'].includes(String(body.reject_status))
                              ? String(body.reject_status)
                              : 'Blocked';

    const results = [];

    for (const L of lines) {
      const received = toNum(L.received_qty, 0);
      const accepted = Math.max(0, toNum(L.accepted_qty, 0));
      const rejected = Math.max(0, toNum(L.rejected_qty, received - accepted));

      // Compute target areas up front so both sections can use them
      const accAreaId = L.receiving_area_id || default_area_id || header.receiving_area_id || null;
      const rejAreaId = reject_area_id || accAreaId || null;

      // ===== ACCEPTED → 'In Receiving' =====
      if (accepted > 0) {
        const existAcc = await StockInReceiving.findOne({
          where: { grn_line_id: L.id, status: 'In Receiving' },
          transaction: t, lock: t.LOCK.UPDATE,
        });

        if (existAcc) {
          if (override || !existAcc.location_area_id) existAcc.location_area_id = accAreaId;
          if (override || !existAcc.rack_no)          existAcc.rack_no          = rack || null;
          if (override || !existAcc.position_no)      existAcc.position_no      = pos  || null;
          existAcc.accepted_qty = accepted;
          existAcc.updated_at   = now();
          await existAcc.save({ transaction: t });
          results.push({ grn_line_id: L.id, id: existAcc.id, updated: true, kind: 'accepted' });
        } else {
          const row = await StockInReceiving.create({
            org_id: orgId,
            grn_line_id: L.id,
            item_id: L.item_id || L.variant_id || L.product_id || null,
            accepted_qty: accepted,
            location_area_id: accAreaId,
            rack_no: rack || null,
            position_no: pos  || null,
            status: 'In Receiving',
            notes: null,
            created_at: now(),
            updated_at: now(),
          }, { transaction: t });
          results.push({ grn_line_id: L.id, id: row.id, created: true, kind: 'accepted' });
        }
      }

      // ===== REJECTED → 'Blocked' / 'Damaged' =====
      if (rejected > 0) {
        const existRej = await StockInReceiving.findOne({
          where: { grn_line_id: L.id, status: { [Op.in]: ['Blocked', 'Damaged'] } },
          transaction: t, lock: t.LOCK.UPDATE,
        });

        if (existRej) {
          if (override) existRej.status = rejectStatus;  // allow flipping Blocked <-> Damaged
          if (override || !existRej.location_area_id) existRej.location_area_id = rejAreaId;
          if (override || !existRej.rack_no)          existRej.rack_no          = (rejectRack || rack) || null;
          if (override || !existRej.position_no)      existRej.position_no      = (rejectPos  || pos ) || null;
          existRej.accepted_qty = rejected;            // reusing column for qty
          existRej.updated_at   = now();
          await existRej.save({ transaction: t });
          results.push({ grn_line_id: L.id, id: existRej.id, updated: true, kind: 'rejected' });
        } else {
          const row = await StockInReceiving.create({
            org_id: orgId,
            grn_line_id: L.id,
            item_id: L.item_id || L.variant_id || L.product_id || null,
            accepted_qty: rejected,
            location_area_id: rejAreaId,
            rack_no: (rejectRack || rack) || null,
            position_no: (rejectPos  || pos ) || null,
            status: rejectStatus,
            notes: null,
            created_at: now(),
            updated_at: now(),
          }, { transaction: t });
          results.push({ grn_line_id: L.id, id: row.id, created: true, kind: 'rejected' });
        }
      }
    }

    return res.status(201).json({ ok: true, result: results });
  });
};
/**
 * PUT /grn/receiving/:id
 * Edit non-sellable record while status is 'In Receiving' or 'Blocked'.
 * Body: location_area (id or name), rack_no, position_no, status?, notes?
 */
exports.update = async (req, res) => {
  const id = Number(req.params.id || 0);
  const orgId = req.user?.org_id || null;
  const body = req.body || {};

  await sequelize.transaction(async (t) => {
    const row = await StockInReceiving.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!row) return res.status(404).json({ message: 'Receiving stock not found' });

    if (!['In Receiving', 'Blocked', 'Damaged'].includes(row.status)) {
      return res.status(400).json({ message: `Cannot edit when status is ${row.status}` });
    }

    // Update area/rack/position
    if (Object.prototype.hasOwnProperty.call(body, 'location_area')) {
      row.location_area_id = await ensureReceivingPoint(orgId, body.location_area, t);
    }
    if (Object.prototype.hasOwnProperty.call(body, 'rack_no')) {
      row.rack_no = clean(body.rack_no) || null;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'position_no')) {
      row.position_no = clean(body.position_no) || null;
    }
    if (Object.prototype.hasOwnProperty.call(body, 'notes')) {
      row.notes = clean(body.notes) || null;
    }

    // Optional status transition (allowed set)
    if (Object.prototype.hasOwnProperty.call(body, 'status')) {
      const next = String(body.status);
      if (!['In Receiving', 'Blocked', 'Damaged'].includes(next)) {
        return res.status(400).json({ message: 'Invalid status transition' });
      }
      row.status = next;
    }

    row.updated_at = now();
    await row.save({ transaction: t });

    res.json(row);
  });
};

/** POST /grn/receiving/:id/block */
exports.block = async (req, res) => {
  await changeStatus(req, res, 'Blocked');
};

/** POST /grn/receiving/:id/unblock */
exports.unblock = async (req, res) => {
  await changeStatus(req, res, 'In Receiving');
};

/** POST /grn/receiving/:id/damaged  (notes optional) */
exports.markDamaged = async (req, res) => {
  await changeStatus(req, res, 'Damaged', (row) => {
    if (req.body?.notes) row.notes = clean(req.body.notes);
  });
};

async function changeStatus(req, res, nextStatus, mutator) {
  const id = Number(req.params.id || 0);
  await sequelize.transaction(async (t) => {
    const row = await StockInReceiving.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!row) return res.status(404).json({ message: 'Receiving stock not found' });

    if (!['In Receiving', 'Blocked', 'Damaged'].includes(row.status)) {
      return res.status(400).json({ message: `Cannot change status from ${row.status}` });
    }

    row.status = nextStatus;
    if (typeof mutator === 'function') mutator(row);
    row.updated_at = now();
    await row.save({ transaction: t });

    res.json({ ok: true, data: row });
  });
}

/**
 * POST /grn/receiving/:id/move-to-inventory
 * Marks this quarantine row as Moved and returns a suggested payload that your
 * future Inventory service can consume to create true on-hand stock + movement.
 *
 * Body (optional): putaway { warehouse_id, bin_id, qty? }  // if qty omitted → full qty
 */
exports.moveToInventory = async (req, res) => {
  const id = Number(req.params.id || 0);
  const putaway = req.body?.putaway || {};
  await sequelize.transaction(async (t) => {
    const row = await StockInReceiving.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!row) return res.status(404).json({ message: 'Receiving stock not found' });

    if (row.status === 'Moved') {
      return res.status(409).json({ message: 'Already moved to inventory' });
    }
    if (row.status === 'Damaged') {
      return res.status(400).json({ message: 'Damaged stock cannot be moved to inventory' });
    }

    const moveQty = clamp(toNum(putaway.qty, row.accepted_qty), 0, row.accepted_qty);
    if (moveQty <= 0) return res.status(400).json({ message: 'Move quantity must be > 0' });

    // Mark moved (simple model: one shot). If you need partial put-away later,
    // you can split the row (create a new one for remainder) before marking this as Moved.
    row.status = 'Moved';
    row.updated_at = now();
    await row.save({ transaction: t });

    // Return a suggested payload for inventory service
    const payload = {
      source: 'GRN',
      grn_line_id: row.grn_line_id,
      item_id: row.item_id,
      qty: moveQty,
      // from (quarantine)
      from_location: {
        type: 'receiving_area',
        id: row.location_area_id,
        rack_no: row.rack_no,
        position_no: row.position_no,
      },
      // to (true inventory)
      to_location: {
        warehouse_id: putaway.warehouse_id || null,
        bin_id: putaway.bin_id || null,
      },
      notes: req.body?.notes || null,
      moved_at: now().toISOString(),
    };

    // TODO: emit event / webhook to Inventory service here.
    res.json({ ok: true, moved: payload });
  });
};
