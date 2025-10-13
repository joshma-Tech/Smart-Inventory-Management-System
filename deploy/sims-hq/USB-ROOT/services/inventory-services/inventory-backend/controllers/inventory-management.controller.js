'use strict';

const crypto = require('crypto');
const {
  Sequelize,
  sequelize,
  IdempotencyKey,
  InventoryBalance,
  InventoryStatusBucket,
  InventoryLedger,
  InventoryDeadstockRollup,
  Location,
} = require('../models');

const { Op } = Sequelize;

/* ───────────────────────── helpers ───────────────────────── */
const sha256 = (obj) => {
  try { return crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex'); }
  catch { return null; }
};
const asDec = (v) => Number.parseFloat(v || 0) || 0;
const toEnum = (v, list, fallback) => {
  const s = String(v || '').toUpperCase();
  return list.includes(s) ? s : fallback;
};
const STATUS_TO_BUCKET = (statusFlag) => {
  switch (String(statusFlag || '').toUpperCase()) {
    case 'NORMAL':  return 'NORMAL';
    case 'DAMAGED': return 'DAMAGED';
    case 'DEAD':    return 'DEAD';
    default:        return 'NORMAL';
  }
};

async function beginIdempotency(scope, idempotencyKey, reqFinger, t) {
  if (!idempotencyKey) {
    throw Object.assign(new Error('idempotency_key is required'), { status: 400 });
  }
  try {
    const row = await IdempotencyKey.create({
      scope,
      idempotency_key: idempotencyKey,
      request_fingerprint: reqFinger || null,
      used_at: Sequelize.literal('CURRENT_TIMESTAMP'),
      //createdAt: Sequelize.literal('CURRENT_TIMESTAMP'),
    }, { transaction: t });
    return { replay: false, row };
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      const row = await IdempotencyKey.findOne({
        where: { scope, idempotency_key: idempotencyKey },
        transaction: t,
      });
      if (row && row.response_table && row.response_id) {
        return { replay: true, row };
      }
      throw Object.assign(new Error('Idempotency key is in-flight. Retry.'), { status: 409 });
    }
    throw err;
  }
}

async function touchDeadstockRollup({ product_id, variant_id, which }, t) {
  const T = InventoryDeadstockRollup.getTableName
    ? InventoryDeadstockRollup.getTableName()
    : 'InventoryDeadstockRollups';
  const v0  = variant_id == null ? 0 : variant_id;               // rollup uses 0 for “no variant”
  const col = which === 'OUT' ? 'last_out_at_normal' : 'last_in_at_normal';

  const sql = `
    INSERT INTO ${T} (product_id, variant_id, ${col})
    VALUES (:p, :v, CURRENT_TIMESTAMP)
    ON DUPLICATE KEY UPDATE
      ${col} = GREATEST(COALESCE(${col}, '1970-01-01'), VALUES(${col}))
  `;
  await sequelize.query(sql, { replacements: { p: product_id, v: v0 }, transaction: t });
}

/** Validate & read available qty at a source location for a specific status bucket. */
async function getAvailableAtSource({ product_id, variant_id, location_id, bucket_code }, t) {
  const vId = variant_id ?? null;

  if (bucket_code === 'NORMAL') {
    const bal = await InventoryBalance.findOne({
      where: { product_id, variant_id: vId, location_id },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    return asDec(bal?.on_hand_nos || 0);
  }

  const row = await InventoryStatusBucket.findOne({
    where: { product_id, variant_id: vId, location_id, bucket_code },
    transaction: t,
    lock: t.LOCK.UPDATE,
  });
  return asDec(row?.qty_nos || 0);
}

/** Adjust balances table (can be positive or negative) */
async function bumpBalance({ product_id, variant_id, location_id, bucket_code, delta }, t) {
  const T = InventoryBalance.getTableName();
  const isNormal = bucket_code === 'NORMAL';
  if (delta === 0) return;

  if (delta > 0) {
    // UPSERT + increment (destination)
    const sql = `
      INSERT INTO ${T}
        (product_id, variant_id, location_id, on_hand_nos, offhand_nos, last_movement_at, updatedAt)
      VALUES
        (:product_id, :variant_id, :location_id, :onInc, :offInc, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON DUPLICATE KEY UPDATE
        on_hand_nos = on_hand_nos + VALUES(on_hand_nos),
        offhand_nos = offhand_nos + VALUES(offhand_nos),
        last_movement_at = CURRENT_TIMESTAMP,
        updatedAt = CURRENT_TIMESTAMP
    `;
    await sequelize.query(sql, {
      replacements: {
        product_id, variant_id: variant_id ?? null, location_id,
        onInc: isNormal ? delta : 0,
        offInc: isNormal ? 0 : delta,
      },
      transaction: t,
    });
  } else {
    // Strict decrement with guard (source)
    const col = isNormal ? 'on_hand_nos' : 'offhand_nos';
    const sql = `
      UPDATE ${T}
      SET ${col} = ${col} + :delta, last_movement_at = CURRENT_TIMESTAMP, updatedAt = CURRENT_TIMESTAMP
      WHERE product_id = :product_id AND variant_id ${variant_id == null ? 'IS NULL' : '= :variant_id'}
        AND location_id = :location_id AND ${col} >= :need
    `;
    const [res] = await sequelize.query(sql, {
      replacements: {
        product_id,
        variant_id,
        location_id,
        delta,
        need: Math.abs(delta),
      },
      transaction: t,
    });
    if ((res?.affectedRows || res) === 0) {
      throw Object.assign(new Error(`Insufficient ${col.replace('_nos','')} at source`), { status: 400 });
    }

    // 🔥 NEW: if both totals are now zero, remove the balance row
    const delSql = `
      DELETE FROM ${T}
      WHERE product_id = :product_id
        AND location_id = :location_id
        AND variant_id ${variant_id == null ? 'IS NULL' : '= :variant_id'}
        AND on_hand_nos <= 0
        AND offhand_nos <= 0
    `;
    await sequelize.query(delSql, {
      replacements: { product_id, variant_id, location_id },
      transaction: t,
    });
  }
}

/** Adjust status-bucket table (positive/negative). */
async function bumpBucket({ product_id, variant_id, location_id, bucket_code, delta }, t) {
  const T = InventoryStatusBucket.getTableName();
  if (delta === 0) return;

  if (delta > 0) {
    // upsert + add
    const sql = `
      INSERT INTO ${T}
        (product_id, variant_id, location_id, bucket_code, qty_nos, updatedAt)
      VALUES
        (:product_id, :variant_id, :location_id, :bucket_code, :delta, CURRENT_TIMESTAMP)
      ON DUPLICATE KEY UPDATE
        qty_nos = qty_nos + VALUES(qty_nos),
        updatedAt = CURRENT_TIMESTAMP
    `;
    await sequelize.query(sql, {
      replacements: {
        product_id,
        variant_id: variant_id ?? null,
        location_id,
        bucket_code,
        delta,
      },
      transaction: t,
    });
  } else {
    // guarded decrement
    const sql = `
      UPDATE ${T}
      SET qty_nos = qty_nos + :delta, updatedAt = CURRENT_TIMESTAMP
      WHERE product_id = :product_id AND variant_id ${variant_id == null ? 'IS NULL' : '= :variant_id'}
        AND location_id = :location_id AND bucket_code = :bucket_code
        AND qty_nos >= :need
    `;
    const [res] = await sequelize.query(sql, {
      replacements: {
        product_id,
        variant_id,
        location_id,
        bucket_code,
        delta,
        need: Math.abs(delta),
      },
      transaction: t,
    });
    if ((res?.affectedRows || res) === 0) {
      throw Object.assign(new Error(`Insufficient bucket ${bucket_code} at source`), { status: 400 });
    }

    // 🔥 NEW: remove zero-qty bucket rows
    const delSql = `
      DELETE FROM ${T}
      WHERE product_id = :product_id
        AND location_id = :location_id
        AND bucket_code = :bucket_code
        AND variant_id ${variant_id == null ? 'IS NULL' : '= :variant_id'}
        AND qty_nos <= 0
    `;
    await sequelize.query(delSql, {
      replacements: { product_id, variant_id, location_id, bucket_code },
      transaction: t,
    });
  }
}

/* ───────────────────────── controllers ───────────────────────── */

/**
 * GET /inventory/management/stock
 * Query: product_id?, variant_id?, location_id?, limit?, offset?
 * Returns balances + bucket breakdown per (product,variant,location)
 */
exports.getStock = async (req, res, next) => {
  try {
    const { product_id, variant_id, location_id } = req.query;
    const limit  = Math.min(parseInt(req.query.limit || '200', 10), 500);
    const offset = Math.max(parseInt(req.query.offset || '0', 10), 0);

    const whereBal = {};
    if (product_id) whereBal.product_id = product_id;
    if (variant_id !== undefined) whereBal.variant_id = variant_id || null;
    if (location_id) whereBal.location_id = location_id;

    const balances = await InventoryBalance.findAll({
      where: whereBal,
      limit, offset,
      order: [['updatedAt', 'DESC']],
    });

    // Pull matching buckets for the same scope
    const whereBkt = {};
    if (product_id) whereBkt.product_id = product_id;
    if (variant_id !== undefined) whereBkt.variant_id = variant_id || null;
    if (location_id) whereBkt.location_id = location_id;

    const buckets = await InventoryStatusBucket.findAll({ where: whereBkt });

    // Shape into rows keyed by p|v|l
    const makeKey = (p, v, l) => `${p}|${v ?? ''}|${l}`;
    const map = new Map();

    for (const b of balances) {
      const k = makeKey(b.product_id, b.variant_id, b.location_id);
      map.set(k, {
        product_id: b.product_id,
        variant_id: b.variant_id,
        location_id: b.location_id,
        on_hand_nos: asDec(b.on_hand_nos),
        offhand_nos: asDec(b.offhand_nos),
        last_movement_at: b.last_movement_at,
        buckets: { NORMAL: 0, DAMAGED: 0, DEAD: 0, OTHER: 0 },
      });
    }

    for (const s of buckets) {
      const k = makeKey(s.product_id, s.variant_id, s.location_id);
      if (!map.has(k)) {
        map.set(k, {
          product_id: s.product_id,
          variant_id: s.variant_id,
          location_id: s.location_id,
          on_hand_nos: 0,
          offhand_nos: 0,
          last_movement_at: null,
          buckets: { NORMAL: 0, DAMAGED: 0, REJECTED: 0, DEAD: 0, OTHER: 0 },
        });
      }
      const row = map.get(k);
      const code = String(s.bucket_code || '').toUpperCase();
const key = ['NORMAL','DAMAGED','DEAD'].includes(code) ? code : 'OTHER';
row.buckets[key] = asDec(s.qty_nos);
    }

    res.json({ ok: true, rows: Array.from(map.values()), count: map.size });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /inventory/management/transfer
 * Body: {
 *   product_id, variant_id?, from_location_id, to_location_id,
 *   status: 'NORMAL'|'DAMAGED'|'DEAD',
 *   qty_nos, note?, user_id?, idempotency_key
 * }
 */
exports.transferStock = async (req, res, next) => {
  const scope = 'INV_MGMT_TRANSFER';
  try {
    const {
      product_id,
      variant_id = null,
      from_location_id,
      to_location_id,
      status = 'NORMAL',
      qty_nos,
      note = null,
      user_id = null,
      idempotency_key,
    } = req.body || {};

    if (!product_id) throw Object.assign(new Error('product_id required'), { status: 400 });
    if (!from_location_id || !to_location_id) {
      throw Object.assign(new Error('from_location_id and to_location_id are required'), { status: 400 });
    }
   {/* if (String(from_location_id) === String(to_location_id)) {
      throw Object.assign(new Error('from and to cannot be the same'), { status: 400 });
    }*/}
    const qty = asDec(qty_nos);
    if (qty <= 0) throw Object.assign(new Error('qty_nos must be > 0'), { status: 400 });

    const status_flag = toEnum(status, ['NORMAL', 'DAMAGED', 'DEAD'], 'NORMAL');
    if (String(status).toUpperCase() === 'REJECTED') {
  throw Object.assign(new Error('REJECTED status is no longer supported'), { status: 400 });
}
    const bucket_code = STATUS_TO_BUCKET(status_flag);

    const payloadHash = sha256({
      product_id, variant_id, from_location_id, to_location_id, status_flag, qty, note, user_id,
    });

    const t = await sequelize.transaction();
    try {
      const idem = await beginIdempotency(scope, idempotency_key, payloadHash, t);
      if (idem.replay) {
        // Return the ledger row previously created
        const prev = await InventoryLedger.findByPk(idem.row.response_id, { transaction: t });
        await t.commit();
        return res.json({ ok: true, idempotent_replay: true, ledger: prev });
      }

      // Check availability at source (lock row)
      const available = await getAvailableAtSource({
        product_id, variant_id, location_id: from_location_id, bucket_code,
      }, t);
      if (available < qty) {
        throw Object.assign(
          new Error(`Insufficient stock at source (${available} < ${qty})`),
          { status: 400 }
        );
      }

      // 1) decrement source (balances + bucket)
      await bumpBalance({ product_id, variant_id, location_id: from_location_id, bucket_code, delta: -qty }, t);
      await bumpBucket ( { product_id, variant_id, location_id: from_location_id, bucket_code, delta: -qty }, t);

      // 2) increment destination (balances + bucket)
      await bumpBalance({ product_id, variant_id, location_id: to_location_id, bucket_code, delta: +qty }, t);
      await bumpBucket ( { product_id, variant_id, location_id: to_location_id, bucket_code, delta: +qty }, t);

      // 3) ledger (single TRANSFER row)
const led = await InventoryLedger.create({
  product_id,
  variant_id,
  qty_signed_nos: qty,            // magnitude of move
  movement_type: 'TRANSFER',      // <-- was 'MOVE' (invalid)
  reason_code: 'TRANSFER',
  status_flag,
  from_location_id,
  to_location_id,
  ref_type: 'MANUAL',             // <-- your enum doesn't include 'TRANSFER'
  ref_id: null,
  supplier_id: null,
  customer_id: null,
  sales_invoice_id: null,
  sales_return_id: null,
  putaway_batch_id: null,
  note,
  user_id,
  idempotency_key: null,
  createdAt: Sequelize.literal('CURRENT_TIMESTAMP'),
}, { transaction: t });

       

      // save idem result
      await idem.row.update({
        response_table: InventoryLedger.getTableName ? InventoryLedger.getTableName() : 'InventoryLedgers',
        response_id: led.id,
      }, { transaction: t });

      await t.commit();
      return res.json({ ok: true, ledger_id: led.id });
    } catch (e) {
      await t.rollback();
      throw e;
    }
  } catch (err) {
    if (!err.status) err.status = 500;
    next(err);
  }
};

/**
 * GET /inventory/management/history
 * Query: product_id?, variant_id?, location_id?, date_from?, date_to?, limit?, offset?
 * Returns recent transfer ledger (MOVE/TRANSFER)
 */
exports.getHistory = async (req, res, next) => {
  try {
    const { product_id, variant_id, location_id, date_from, date_to } = req.query;
    const limit  = Math.min(parseInt(req.query.limit || '100', 10), 500);
    const offset = Math.max(parseInt(req.query.offset || '0', 10), 0);

    const where = {
      reason_code: 'TRANSFER',
    };
    if (product_id) where.product_id = product_id;
    if (variant_id !== undefined) where.variant_id = variant_id || null;
    if (location_id) {
      where[Op.or] = [
        { from_location_id: location_id },
        { to_location_id:   location_id },
      ];
    }
    if (date_from || date_to) {
      where.createdAt = {};
      if (date_from) where.createdAt[Op.gte] = new Date(date_from + 'T00:00:00');
      if (date_to)   where.createdAt[Op.lte] = new Date(date_to   + 'T23:59:59');
    }

    const rows = await InventoryLedger.findAll({
      where,
      order: [['id', 'DESC']],
      limit, offset,
    });

    res.json({ ok: true, rows, count: rows.length });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /inventory/management/export
 * Same filters as history; returns CSV
 */
exports.exportHistory = async (req, res, next) => {
  try {
    // Reuse getHistory filters
    const { product_id, variant_id, location_id, date_from, date_to } = req.query;

    const where = { reason_code: 'TRANSFER' };
    if (product_id) where.product_id = product_id;
    if (variant_id !== undefined) where.variant_id = variant_id || null;
    if (location_id) {
      where[Op.or] = [
        { from_location_id: location_id },
        { to_location_id:   location_id },
      ];
    }
    if (date_from || date_to) {
      where.createdAt = {};
      if (date_from) where.createdAt[Op.gte] = new Date(date_from + 'T00:00:00');
      if (date_to)   where.createdAt[Op.lte] = new Date(date_to   + 'T23:59:59');
    }

    const rows = await InventoryLedger.findAll({ where, order: [['id', 'DESC']] });

    const header = [
      'id','product_id','variant_id','status_flag','qty_nos',
      'from_location_id','to_location_id','user_id','note','createdAt'
    ];
    const csvLines = [header.join(',')];

    for (const r of rows) {
      csvLines.push([
        r.id,
        r.product_id,
        r.variant_id ?? '',
        r.status_flag,
        asDec(r.qty_signed_nos),
        r.from_location_id ?? '',
        r.to_location_id ?? '',
        r.user_id ?? '',
        (r.note || '').toString().replace(/[\r\n,]+/g, ' ').slice(0, 300),
        r.createdAt?.toISOString?.() || '',
      ].join(','));
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="inventory-transfers.csv"');
    res.send(csvLines.join('\n'));
  } catch (err) {
    next(err);
  }
};

/**
 * GET /inventory/management/map
 * Optional query: q? (search), depth? (1..4), root_id? (start at a node)
 * Returns hierarchy: floors → zones → racks → shelves
 */
exports.getMapHierarchy = async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    const depth = Math.max(1, Math.min(parseInt(req.query.depth || '4', 10), 4));
    const root_id = req.query.root_id ? Number(req.query.root_id) : null;

    const where = {};
    if (q) where.name = { [Op.like]: `%${q}%` };
    if (root_id) where.id = root_id;

    // Pull all nodes we might need; let’s keep it simple & small (you can paginate later)
    const all = await Location.findAll({
      where: q ? where : undefined,
      order: [['type', 'ASC'], ['name', 'ASC']],
    });

    // If not filtering, fetch everything (so we can build complete tree)
    if (!q && !root_id) {
      const extra = await Location.findAll({
        order: [['type', 'ASC'], ['name', 'ASC']],
      });
      // avoid duplicates
      const map = new Map();
      for (const row of [...all, ...extra]) map.set(row.id, row);
      buildAndSend(Array.from(map.values()));
      return;
    }

    buildAndSend(all);

    function buildAndSend(list) {
      // Index by id and by parent_id
      const byId = new Map();
      const byParent = new Map();
      for (const n of list) {
        byId.set(n.id, n);
        const pid = n.parent_id ?? null;
        if (!byParent.has(pid)) byParent.set(pid, []);
        byParent.get(pid).push(n);
      }

      const TYPES = ['FLOOR', 'ZONE', 'RACK', 'SHELF'];
      function build(node, d) {
        const out = {
          id: node.id,
          name: node.name,
          code: node.full_code || node.code || null,
          type: node.type,
          children: [],
        };
        if (d >= depth) return out;
        const kids = (byParent.get(node.id) || [])
          .filter((k) => TYPES.indexOf(k.type) === TYPES.indexOf(node.type) + 1);
        out.children = kids.map((k) => build(k, d + 1));
        return out;
      }

      // roots: FLOORS (or given root_id)
      const roots = root_id
        ? (byId.has(root_id) ? [byId.get(root_id)] : [])
        : (list.filter((n) => n.type === 'FLOOR'));

      const tree = roots.map((r) => build(r, 1));
      res.json({ ok: true, tree });
    }
  } catch (err) {
    next(err);
  }
};

// management.js


exports.getSellable = async (req, res, next) => {
  try {
    const rawKeys = String(req.query.keys || '');
    const keys = rawKeys.split(',')
      .map(s => s.trim())
      .filter(Boolean)
      .map(k => {
        const [p, v] = k.split(':');
        return {
          key: k,
          product_id: Number(p),
          variant_id: (v === 'null' || v === undefined) ? null : Number(v),
        };
      });

    if (!keys.length) return res.json({ ok: true, rows: {} });

    // ---- totals mode? ----
    const agg = String(req.query.aggregate || req.query.scope || '').toUpperCase();
    const lid = req.query.location_id;
    const lidStr = lid == null ? '' : String(lid).toLowerCase();
    const wantsTotal =
      agg === 'TOTAL' ||
      req.query.totals === '1' ||
      lid == null ||
      ['all', 'total', '0', '-1', ''].includes(lidStr);

    // Build OR list for (product_id, variant_id)
    const ors = keys.map(({ product_id, variant_id }) => ({
      product_id,
      ...(variant_id === null ? { variant_id: { [Op.is]: null } } : { variant_id }),
    }));

    if (wantsTotal) {
      // sum across ALL locations
      const rows = await InventoryBalance.findAll({
        where: { [Op.or]: ors },
        attributes: [
          'product_id',
          'variant_id',
          [sequelize.fn('SUM', sequelize.col('on_hand_nos')), 'sum_on_hand'],
          [sequelize.fn('MAX', sequelize.col('updatedAt')), 'as_of'],
        ],
        group: ['product_id', 'variant_id'],
      });

      const out = {};
      for (const k of keys) {
        const r = rows.find(r =>
          Number(r.product_id) === k.product_id &&
          ((k.variant_id === null && r.variant_id == null) ||
           Number(r.variant_id) === k.variant_id)
        );
        out[k.key] = {
          sellable: asDec(r ? r.get('sum_on_hand') : 0),
          as_of: r?.get('as_of')?.toISOString?.() || new Date().toISOString(),
        };
      }
      return res.json({ ok: true, rows: out, mode: 'TOTAL' });
    }

    // ---- location-specific mode (existing behavior) ----
    const location_id = Number(req.query.location_id);
    if (!location_id) {
      return res.status(400).json({ ok: false, error: 'location_id required (or pass aggregate=total)' });
    }

    const rows = await InventoryBalance.findAll({
      where: { [Op.or]: ors.map(o => ({ ...o, location_id })) },
      attributes: ['product_id', 'variant_id', 'on_hand_nos', 'updatedAt'],
    });

    const out = {};
    for (const k of keys) {
      const r = rows.find(r =>
        Number(r.product_id) === k.product_id &&
        ((k.variant_id === null && r.variant_id == null) ||
         Number(r.variant_id) === k.variant_id)
      );
      out[k.key] = {
        sellable: asDec(r?.on_hand_nos),
        as_of: r?.updatedAt?.toISOString?.() || new Date().toISOString(),
      };
    }
    return res.json({ ok: true, rows: out, mode: `LOC:${location_id}` });
  } catch (err) { next(err); }
};
// wire: router.get('/sellable', management.getSellable);

/** POST /inventory/management/sales/fulfill
 * Body: {
 *   bill_id, user_id?,
 *   lines: [ { product_id, variant_id:null|number, qty_nos } ],
 *   idempotency_key
 * }
 * Greedy pick: max-qty shelf first → OUT ledger rows per shelf.
 */
exports.fulfillSale = async (req, res, next) => {
  const scope = 'INV_SALES_FULFILL';
  try {
    const { bill_id, user_id = null, idempotency_key, lines = [] } = req.body || {};
    if (!bill_id) throw Object.assign(new Error('bill_id required'), { status: 400 });
    if (!Array.isArray(lines) || lines.length === 0) {
      throw Object.assign(new Error('lines[] required'), { status: 400 });
    }

    // deterministic fingerprint for idempotency
    const payloadHash = sha256({
      bill_id,
      user_id,
      lines: lines.map(l => ({
        product_id: Number(l.product_id),
        variant_id: l.variant_id == null ? null : Number(l.variant_id),
        qty_nos: Number(l.qty_nos)
      }))
    });

    const t = await sequelize.transaction();
    try {
      const idem = await beginIdempotency(scope, idempotency_key, payloadHash, t);
      if (idem.replay) {
        const prev = await InventoryLedger.findByPk(idem.row.response_id, { transaction: t });
        await t.commit();
        return res.json({ ok: true, idempotent_replay: true, last_ledger: prev || null });
      }

      const T_BAL = InventoryBalance.getTableName();
      const posted = [];
      let lastLedId = null;

      for (const raw of lines) {
        const product_id = Number(raw.product_id);
        const variant_id = raw.variant_id == null ? null : Number(raw.variant_id);
        const need = asDec(raw.qty_nos);
        if (!product_id || need <= 0) continue;

        // shelves with sellable (NORMAL/on_hand) — greedy by biggest first
        const [shelves] = await sequelize.query(
          `
          SELECT location_id, on_hand_nos
          FROM ${T_BAL}
          WHERE product_id = :p
            AND ${variant_id == null ? 'variant_id IS NULL' : 'variant_id = :v'}
            AND on_hand_nos > 0
          ORDER BY on_hand_nos DESC, updatedAt DESC, location_id ASC
          `,
          { replacements: { p: product_id, v: variant_id }, transaction: t }
        );

        let remaining = need;
        const chunks = [];

        // quick total check
        const totalAvail = shelves.reduce((s, r) => s + asDec(r.on_hand_nos), 0);
        if (totalAvail + 1e-9 < remaining) {
          throw Object.assign(
            new Error(`Insufficient total sellable for product ${product_id}${variant_id==null?'':':'+variant_id}. Need ${need}, have ${totalAvail}.`),
            { status: 400 }
          );
        }

        for (const row of shelves) {
          if (remaining <= 0) break;
          const take = Math.min(remaining, asDec(row.on_hand_nos));
          if (take <= 0) continue;

          // decrement NORMAL at this shelf
          await bumpBalance({ product_id, variant_id, location_id: row.location_id, bucket_code: 'NORMAL', delta: -take }, t);
          await bumpBucket ( { product_id, variant_id, location_id: row.location_id, bucket_code: 'NORMAL', delta: -take }, t);

          // ledger OUT (external)
          const led = await InventoryLedger.create({
            product_id,
            variant_id,
            qty_signed_nos: -take,
            movement_type: 'OUT',
            reason_code: 'ADJUST',            // keep enum unchanged
            status_flag: 'NORMAL',
            from_location_id: row.location_id,
            to_location_id: null,             // external
            ref_type: 'INVOICE',
            ref_id: bill_id,
            sales_invoice_id: bill_id,        // optional, model has field
            note: `Sale fulfillment for bill ${bill_id}`,
            user_id,
            idempotency_key: null,
            createdAt: Sequelize.literal('CURRENT_TIMESTAMP'),
          }, { transaction: t });
           // mark a fresh external OUT so dead-stock age resets
         await touchDeadstockRollup({ product_id, variant_id, which: 'OUT' }, t);

          lastLedId = led.id;
          chunks.push({ location_id: row.location_id, picked: take });
          remaining -= take;
        }

        posted.push({
          product_id, variant_id, requested: need, fulfilled: need - remaining, chunks
        });
      }

      // save idempotent response pointer (last ledger id is enough)
      await IdempotencyKey.update(
        { response_table: InventoryLedger.getTableName(), response_id: lastLedId || 0 },
        { where: { id: idem.row.id }, transaction: t }
      );

      await t.commit();
      return res.json({ ok: true, bill_id, posted });
    } catch (e) {
      await t.rollback();
      if (!e.status) e.status = 500;
      next(e);
    }
  } catch (err) {
    next(err);
  }
};