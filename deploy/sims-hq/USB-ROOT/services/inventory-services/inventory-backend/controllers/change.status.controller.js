'use strict';
const crypto = require('crypto');
const {
  Sequelize,
  sequelize,
  IdempotencyKey,
  InventoryBalance,
  InventoryStatusBucket,
  InventoryLedger,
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
const VALID_STATUS = ['NORMAL','DAMAGED','DEAD'];
const STATUS_TO_BUCKET = (statusFlag) => {
  const s = String(statusFlag || '').toUpperCase();
  return VALID_STATUS.includes(s) ? s : 'NORMAL';
};
/** Begin idempotency, or short-circuit with previous response. */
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
      createdAt: Sequelize.literal('CURRENT_TIMESTAMP'),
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
      throw Object.assign(new Error('Idempotency key in-flight. Retry.'), { status: 409 });
    }
    throw err;
  }
}
/** Current available qty in a bucket at a (product,variant,location) */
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
/** Adjust balances table (+/-) and keep rows tidy */
async function bumpBalance({ product_id, variant_id, location_id, bucket_code, delta }, t) {
  const T = InventoryBalance.getTableName();
  const isNormal = bucket_code === 'NORMAL';
  if (delta === 0) return;
  if (delta > 0) {
    // upsert + increment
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
        product_id,
        variant_id: variant_id ?? null,
        location_id,
        onInc: isNormal ? delta : 0,
        offInc: isNormal ? 0 : delta,
      },
      transaction: t,
    });
  } else {
    // guarded decrement
    const col = isNormal ? 'on_hand_nos' : 'offhand_nos';
    const sql = `
      UPDATE ${T}
      SET ${col} = ${col} + :delta, last_movement_at = CURRENT_TIMESTAMP, updatedAt = CURRENT_TIMESTAMP
      WHERE product_id = :product_id AND variant_id ${variant_id == null ? 'IS NULL' : '= :variant_id'}
        AND location_id = :location_id AND ${col} >= :need
    `;
    const [res] = await sequelize.query(sql, {
      replacements: {
        product_id, variant_id, location_id,
        delta, need: Math.abs(delta),
      },
      transaction: t,
    });
    if ((res?.affectedRows || res) === 0) {
      throw Object.assign(new Error(`Insufficient ${col.replace('_nos','')} at source`), { status: 400 });
    }
    // delete empty total rows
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
/** Adjust status bucket (+/-) and prune zero rows */
async function bumpBucket({ product_id, variant_id, location_id, bucket_code, delta }, t) {
  const T = InventoryStatusBucket.getTableName();
  if (delta === 0) return;
  if (delta > 0) {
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
      replacements: { product_id, variant_id: variant_id ?? null, location_id, bucket_code, delta },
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
    // remove zero/negative bucket rows to keep table lean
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
/* ───────────────────────── controller actions ───────────────────────── */
/**
 * GET /inventory/status-change
 * Query: product_id?, variant_id?, location_id?, date_from?, date_to?, limit?, offset?
 */
exports.list = async (req, res, next) => {
  try {
    const { product_id, variant_id, location_id, date_from, date_to } = req.query;
    const limit  = Math.min(parseInt(req.query.limit || '100', 10), 500);
    const offset = Math.max(parseInt(req.query.offset || '0', 10), 0);
    // We identify status-change rows as same-shelf TRANSFERs with reason_code != 'TRANSFER'
    // (created by this controller). If you prefer, add a dedicated reason_code e.g. 'STATUS_CHANGE'.
    const where = {
      movement_type: 'TRANSFER',
      // created by this controller (we store reason_code from user or 'ADJUST')
      // If you later add a dedicated code, filter for that too.
    };
    if (product_id) where.product_id = product_id;
    if (variant_id !== undefined) where.variant_id = variant_id || null;
    if (location_id) {
      where.from_location_id = location_id;
      where.to_location_id   = location_id;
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
 * POST /inventory/status-change
 * Body: {
 *   product_id, variant_id?, location_id,
 *   from_status: 'NORMAL'|'DAMAGED'|'DEAD',
 *   to_status:   'NORMAL'|'DAMAGED'|'DEAD',
 *   qty_nos,
 *   reason_code?, note?, user_id?, idempotency_key
 * }
 */
exports.create = async (req, res, next) => {
  const scope = 'INV_STATUS_CHANGE';
  try {
    const {
      product_id,
      variant_id = null,
      location_id,
      from_status,
      to_status,
      qty_nos,
      reason_code = null,
      note = null,
      user_id = null,
      idempotency_key,
    } = req.body || {};
    if (!product_id) throw Object.assign(new Error('product_id required'), { status: 400 });
    if (!location_id) throw Object.assign(new Error('location_id required'), { status: 400 });
    const fromFlag = toEnum(from_status, VALID_STATUS, null);
    const toFlag   = toEnum(to_status,   VALID_STATUS, null);
    if (!fromFlag || !toFlag) throw Object.assign(new Error('invalid from/to status'), { status: 400 });
    if (fromFlag === toFlag)  throw Object.assign(new Error('from and to status cannot be same'), { status: 400 });
    const qty = asDec(qty_nos);
    if (qty <= 0) throw Object.assign(new Error('qty_nos must be > 0'), { status: 400 });
    // Require a reason when moving into/out of sellable
    const needsReason =
      (fromFlag === 'NORMAL' && ['DAMAGED','DEAD'].includes(toFlag)) ||
      (toFlag   === 'NORMAL' && ['DAMAGED','DEAD'].includes(fromFlag));
    if (needsReason && !reason_code) {
      throw Object.assign(new Error('reason_code required for this status change'), { status: 400 });
    }
    const payloadHash = sha256({
      product_id, variant_id, location_id, fromFlag, toFlag, qty, reason_code, note, user_id,
    });
    const t = await sequelize.transaction();
    try {
      const idem = await beginIdempotency(scope, idempotency_key, payloadHash, t);
      if (idem.replay) {
        const prev = await InventoryLedger.findByPk(idem.row.response_id, { transaction: t });
        await t.commit();
        return res.json({ ok: true, idempotent_replay: true, ledger: prev });
      }
      // availability (lock)
      const available = await getAvailableAtSource({
        product_id, variant_id, location_id, bucket_code: fromFlag,
      }, t);
      if (available < qty) {
        throw Object.assign(
          new Error(`Insufficient stock in ${fromFlag} (${available} < ${qty})`),
          { status: 400 }
        );
      }
      // decrement source, increment destination — same shelf
      await bumpBalance({ product_id, variant_id, location_id, bucket_code: fromFlag, delta: -qty }, t);
      await bumpBucket ( { product_id, variant_id, location_id, bucket_code: fromFlag, delta: -qty }, t);
      await bumpBalance({ product_id, variant_id, location_id, bucket_code: toFlag,   delta: +qty }, t);
      await bumpBucket ( { product_id, variant_id, location_id, bucket_code: toFlag,   delta: +qty }, t);
      // ledger
      const led = await InventoryLedger.create({
        product_id,
        variant_id,
        qty_signed_nos: qty,
        movement_type: 'TRANSFER',          // consistent with other stock moves
        reason_code: reason_code || 'ADJUST',
        status_flag: toFlag,                 // destination status
        from_location_id: location_id,
        to_location_id:   location_id,
        ref_type: 'MANUAL',
        ref_id: null,
        supplier_id: null,
        customer_id: null,
        note,
        user_id,
        idempotency_key: null,
        createdAt: Sequelize.literal('CURRENT_TIMESTAMP'),
      }, { transaction: t });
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
 * PUT /inventory/status-change/:id
 * Body: { reason_code?, note? }
 * (No qty/status changes here—those would be a new status-change)
 */
exports.update = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!id) throw Object.assign(new Error('invalid id'), { status: 400 });
    const { reason_code, note } = req.body || {};
    if (reason_code == null && note == null) {
      throw Object.assign(new Error('nothing to update'), { status: 400 });
    }
    const row = await InventoryLedger.findByPk(id);
    if (!row) throw Object.assign(new Error('not found'), { status: 404 });
    // Only allow editing rows created by this controller (same-shelf TRANSFER)
    if (row.movement_type !== 'TRANSFER' ||
        String(row.from_location_id) !== String(row.to_location_id)) {
      throw Object.assign(new Error('not a status-change row'), { status: 400 });
    }
    await row.update({
      reason_code: reason_code ?? row.reason_code,
      note: note ?? row.note,
    });
    res.json({ ok: true, id: row.id });
  } catch (err) {
    next(err);
  }
};
/**
 * DELETE /inventory/status-change/:id
 * NOTE: Reversal/voiding policy can be complex (permissions, time window, etc.)
 * For now we keep this as Not Implemented to avoid corrupting balances.
 */
exports.remove = async (req, res, next) => {
  try {
    return res.status(501).json({ error: 'Status-change reversal not implemented yet' });
  } catch (err) {
    next(err);
  }
};
/**
 * GET /inventory/status-change/export
 * Same filters as list; outputs CSV
 */
exports.exportCSV = async (req, res, next) => {
  try {
    const { product_id, variant_id, location_id, date_from, date_to } = req.query;
    const where = { movement_type: 'TRANSFER' };
    if (product_id) where.product_id = product_id;
    if (variant_id !== undefined) where.variant_id = variant_id || null;
    if (location_id) {
      where.from_location_id = location_id;
      where.to_location_id   = location_id;
    }
    if (date_from || date_to) {
      where.createdAt = {};
      if (date_from) where.createdAt[Op.gte] = new Date(date_from + 'T00:00:00');
      if (date_to)   where.createdAt[Op.lte] = new Date(date_to   + 'T23:59:59');
    }
    const rows = await InventoryLedger.findAll({ where, order: [['id', 'DESC']] });
    const header = [
      'id','product_id','variant_id','to_status','qty_nos',
      'location_id','reason_code','user_id','note','createdAt'
    ];
    const csv = [header.join(',')];
    for (const r of rows) {
      csv.push([
        r.id,
        r.product_id,
        r.variant_id ?? '',
        r.status_flag,
        asDec(r.qty_signed_nos),
        r.from_location_id ?? '', // same as to_location_id
        r.reason_code || '',
        r.user_id ?? '',
        (r.note || '').toString().replace(/[\r\n,]+/g, ' ').slice(0, 300),
        r.createdAt?.toISOString?.() || '',
      ].join(','));
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="inventory-status-change.csv"');
    res.send(csv.join('\n'));
  } catch (err) {
    next(err);
  }
};


