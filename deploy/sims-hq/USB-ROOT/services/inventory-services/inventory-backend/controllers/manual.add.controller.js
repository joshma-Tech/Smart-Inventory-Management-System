// services/inventory-services/inventory-backend/controllers/manual.add.controller.js
'use strict';

const crypto = require('crypto');
const {
  Sequelize,
  sequelize,
  IdempotencyKey,
  InventoryBalance,
  InventoryStatusBucket,
  InventoryLedger,
  Location,
} = require('../models');

const { Op } = Sequelize;

/* ───────────────────────── helpers ───────────────────────── */
const sha256 = (obj) => {
  try { return crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex'); }
  catch { return null; }
};

const sha256Str = (s) =>
  crypto.createHash('sha256').update(String(s)).digest('hex');

/** Keep idempotency keys <= 64 for DB column */
const normKey = (k) => {
  const s = String(k || '');
  return s.length > 64 ? sha256Str(s) : s;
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
  const key = normKey(idempotencyKey);
  try {
    const row = await IdempotencyKey.create({
      scope,
      idempotency_key: key,
      request_fingerprint: reqFinger || null,
      used_at: Sequelize.literal('CURRENT_TIMESTAMP'),
      createdAt: Sequelize.literal('CURRENT_TIMESTAMP'),
    }, { transaction: t });
    return { replay: false, row };
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      const row = await IdempotencyKey.findOne({
        where: { scope, idempotency_key: key },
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

/** Opening must exist for product+variant (any historical OPENING) */
async function ensureOpeningExists(product_id, variant_id, t) {
  const vId = variant_id ?? null;
  const cnt = await InventoryLedger.count({
    where: {
      product_id,
      variant_id: vId,
      [Op.or]: [
        // legacy data might have used movement_type='OPENING'
        { movement_type: 'OPENING' },
        { reason_code: 'OPENING' },
      ],
    },
    transaction: t,
  });
  if (!cnt) {
    const e = new Error('Opening stock not done for this product/variant. Go to Put-away → Opening.');
    e.status = 400;
    e.code = 'OPENING_NOT_DONE';
    throw e;
  }
}

/** +/− balances */
async function bumpBalance({ product_id, variant_id, location_id, bucket_code, delta }, t) {
  const T = InventoryBalance.getTableName();
  const isNormal = bucket_code === 'NORMAL';
  if (delta === 0) return;

  if (delta > 0) {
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
    // guarded decrement
    const col = isNormal ? 'on_hand_nos' : 'offhand_nos';
    const sql = `
      UPDATE ${T}
      SET ${col} = ${col} + :delta, last_movement_at = CURRENT_TIMESTAMP, updatedAt = CURRENT_TIMESTAMP
      WHERE product_id = :product_id AND variant_id ${variant_id == null ? 'IS NULL' : '= :variant_id'}
        AND location_id = :location_id AND ${col} >= :need
    `;
    const [res] = await sequelize.query(sql, {
      replacements: { product_id, variant_id, location_id, delta, need: Math.abs(delta) },
      transaction: t,
    });
    if ((res?.affectedRows || res) === 0) {
      throw Object.assign(new Error(`Insufficient ${col.replace('_nos','')} to decrement`), { status: 400 });
    }

    // prune zero rows (optional)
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

/** +/− bucket */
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
      replacements: { product_id, variant_id, location_id, bucket_code, delta, need: Math.abs(delta) },
      transaction: t,
    });
    if ((res?.affectedRows || res) === 0) {
      throw Object.assign(new Error(`Insufficient bucket ${bucket_code} to decrement`), { status: 400 });
    }

    // prune zero rows (optional)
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

async function assertShelf(location_id, t) {
  const loc = await Location.findByPk(location_id, { transaction: t });
  if (!loc) throw Object.assign(new Error('location_id not found'), { status: 400 });
  if (String(loc.type).toUpperCase() !== 'SHELF') {
    throw Object.assign(new Error('location_id must be a SHELF'), { status: 400 });
  }
}

/* ───────────────────────── controllers ───────────────────────── */

/**
 * POST /inventory/manual-add
 * Body:
 * {
 *   idempotency_key,
 *   reason_code?: 'ADJUST' (default),
 *   note?: string,
 *   entries: [
 *     { product_id, variant_id?, to_location_id, status: 'NORMAL'|'DAMAGED'|'DEAD', qty_nos, user_id? }
 *   ]
 * }
 * Rules:
 *  - Opening must exist for product+variant
 *  - REJECTED not allowed
 *  - Each entry is idempotent using sha256(idempotency_key + entry-fingerprint)
 */
exports.create = async (req, res, next) => {
  const scope = 'INV_MANUAL_ADD';
  try {
    const { idempotency_key, reason_code = 'ADJUST', note = null } = req.body || {};
    const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
    if (!entries.length) throw Object.assign(new Error('entries required'), { status: 400 });

    const t = await sequelize.transaction();
    try {
      const createdIds = [];

      for (let i = 0; i < entries.length; i++) {
        const raw = entries[i] || {};
        const {
          product_id,
          variant_id = null,
          to_location_id,
          status = 'NORMAL',
          qty_nos,
          user_id = null,
        } = raw;

        if (!product_id) throw Object.assign(new Error(`entries[${i}].product_id required`), { status: 400 });
        if (!to_location_id) throw Object.assign(new Error(`entries[${i}].to_location_id required`), { status: 400 });

        const status_flag = toEnum(status, ['NORMAL', 'DAMAGED', 'DEAD'], 'NORMAL');
        if (String(status).toUpperCase() === 'REJECTED') {
          throw Object.assign(new Error('REJECTED status is no longer supported'), { status: 400 });
        }

        const qty = asDec(qty_nos);
        if (qty <= 0) throw Object.assign(new Error(`entries[${i}].qty_nos must be > 0`), { status: 400 });

        // hard rule: opening must exist
        await ensureOpeningExists(product_id, variant_id, t);

        // shelf guard
        await assertShelf(to_location_id, t);

        // entry-level idempotency (stable fingerprint)
        const entryFingerprint = sha256({
          product_id, variant_id, to_location_id, status_flag, qty, reason_code, note
        });
        const compositeRaw = `${idempotency_key}|${entryFingerprint}`;
        const entryKey = sha256Str(compositeRaw); // always 64 chars

        const idem = await beginIdempotency(scope, entryKey, entryFingerprint, t);
        if (idem.replay) {
          const prev = await InventoryLedger.findByPk(idem.row.response_id, { transaction: t });
          if (prev) createdIds.push(prev.id);
          continue;
        }

        const bucket_code = STATUS_TO_BUCKET(status_flag);

        // increment balance + bucket at destination
        await bumpBalance({ product_id, variant_id, location_id: to_location_id, bucket_code, delta: +qty }, t);
        await bumpBucket ( { product_id, variant_id, location_id: to_location_id, bucket_code, delta: +qty }, t);

        // ledger row (one per split)
        const led = await InventoryLedger.create({
          product_id,
          variant_id,
          qty_signed_nos: qty,              // magnitude added
          movement_type: 'IN',              // <— IMPORTANT: short code allowed by DB
          reason_code: reason_code || 'ADJUST',
          status_flag,
          from_location_id: null,
          to_location_id,
          ref_type: 'MANUAL',
          ref_id: null,
          supplier_id: null,
          customer_id: null,
          sales_invoice_id: null,
          sales_return_id: null,
          putaway_batch_id: null,
          note,
          user_id,
          idempotency_key: null,
         // createdAt: Sequelize.literal('CURRENT_TIMESTAMP'),
        }, { transaction: t });

        // save idem result
        await idem.row.update({
          response_table: InventoryLedger.getTableName ? InventoryLedger.getTableName() : 'InventoryLedgers',
          response_id: led.id,
        }, { transaction: t });

        createdIds.push(led.id);
      }

      await t.commit();
      return res.json({ ok: true, ledger_ids: createdIds });
    } catch (e) {
      await t.rollback();
      throw e;
    }
  } catch (err) {
    if (!err.status) err.status = 500;
    next(err);
  }
};

/* ───────────────────────── NOT NEEDED NOW (kept as comments) ─────────────────────────
exports.list = async (req, res, next) => { /* not required for now */ /* };

exports.update = async (req, res, next) => { /* not required for now */ /* };

exports.remove = async (req, res, next) => { /* not required for now */ /* };

exports.exportCSV = async (req, res, next) => { /* not required for now */ /* };
──────────────────────────────────────────────────────────────────────────────────── */