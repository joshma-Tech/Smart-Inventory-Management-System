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

const sha256 = (obj) => {
  try {
    return crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
  } catch {
    return null;
  }
};
const asDec = (v) => Number.parseFloat(v || 0) || 0;

const keyFromUrl = (s) => {
  const m = String(s || '').match(/^\/inventory\/media\/(.+)$/);
  return m ? decodeURIComponent(m[1]) : '';
};

const buildNoteJSON = (reason, attKey) => {
  const payload = { reason: String(reason || '').trim(), att_key: attKey };
  let note = JSON.stringify(payload);
  const LIMIT = 512; // VARCHAR(512)
  if (Buffer.byteLength(note, 'utf8') > LIMIT) {
    // truncate reason to fit
    const min = JSON.stringify({ att_key: attKey }).length + 20;
    const room = Math.max(LIMIT - min, 0);
    payload.reason = payload.reason.slice(0, room);
    note = JSON.stringify(payload);
  }
  return note;
};



/** Begin idempotency, or short-circuit with previous response. */
async function beginIdempotency(scope, idempotencyKey, reqFinger, t) {
  if (!idempotencyKey) {
    throw Object.assign(new Error('idempotency_key is required'), { status: 400 });
  }
  try {
    const row = await IdempotencyKey.create(
      {
        scope,
        idempotency_key: idempotencyKey,
        request_fingerprint: reqFinger || null,
        used_at: Sequelize.literal('CURRENT_TIMESTAMP'),
        createdAt: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      { transaction: t }
    );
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

/** Current available qty in a bucket at (product,variant,location) — locks the row */
async function getAvailableDamaged({ product_id, variant_id, location_id }, t) {
  const row = await InventoryStatusBucket.findOne({
    where: {
      product_id,
      variant_id: variant_id ?? null,
      location_id,
      bucket_code: 'DAMAGED',
    },
    transaction: t,
    lock: t.LOCK.UPDATE,
  });
  return asDec(row?.qty_nos || 0);
}

/** Adjust balances (+/-) with guarded decrement and tidy deletes */
async function bumpBalance({ product_id, variant_id, location_id, bucket_code, delta }, t) {
  const T = InventoryBalance.getTableName();
  const isNormal = bucket_code === 'NORMAL';
  if (delta === 0) return;

  if (delta > 0) {
    // increment (upsert)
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
    // decrement with guard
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
      throw Object.assign(new Error(`Insufficient ${col.replace('_nos', '')} at source`), { status: 400 });
    }
    // prune empty total rows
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

/** Adjust status bucket (+/-) with guarded decrement and tidy deletes */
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

/**
 * POST /api/inventory/remove-damaged
 * Body (JSON or x-www-form-urlencoded):
 * {
 *   product_id, variant_id?, location_id,
 *   qty_nos (> 0),
 *   reason (text, required),
 *   // one of (MANDATORY):
 *   // 1) attachment_key (preferred) -> key returned by /inventory/media/upload
 *   // 2) attachment_url              -> /inventory/media/<key>
 *   idempotency_key (required),
 *   user_id?   // optional, for audit
 * }
 *
 * Client flow:
 *   1) POST /inventory/media/upload?scope=remove-damaged&refId=<product_id>  (form-data: file)
 *      -> { ok:true, key, url }
 *   2) POST /api/inventory/remove-damaged with attachment_key=<key> (or attachment_url=<url>)
 */
exports.removeDamaged = async (req, res, next) => {
  const scope = 'INV_REMOVE_DAMAGED';
  try {
    const {
      product_id,
      variant_id = null,
      location_id,
      qty_nos,
      reason,
      attachment_key,                 // 👈 prefer this
      attachment_url,                 // 👈 or this
      idempotency_key,
      user_id = null,
    } = req.body || {};

    if (!product_id) throw Object.assign(new Error('product_id required'), { status: 400 });
    if (!location_id) throw Object.assign(new Error('location_id required'), { status: 400 });

    const qty = Number.parseFloat(qty_nos || 0) || 0;
    if (!(qty > 0)) throw Object.assign(new Error('qty_nos must be > 0'), { status: 400 });
    if (!String(reason || '').trim()) {
      throw Object.assign(new Error('reason is required'), { status: 400 });
    }

// ---- normalize & validate attachment (MANDATORY) ----
const keyInput = String(attachment_key || '').trim();
const urlInput = String(attachment_url || '').trim();
const attKey = keyInput || keyFromUrl(urlInput);
if (!attKey) throw Object.assign(new Error('attachment (photo) is required'), { status: 400 });
const attUrl = `/inventory/media/${encodeURIComponent(attKey)}`;

// Stable payload hash based on attKey
const payloadHash = (() => {
  try {
    return crypto.createHash('sha256').update(JSON.stringify({
      product_id, variant_id, location_id, qty, reason, att_key: attKey, user_id
    })).digest('hex');
  } catch { return null; }
})();

    const t = await sequelize.transaction();
    try {
      const idem = await beginIdempotency(scope, idempotency_key, payloadHash, t);
      if (idem.replay) {
        const prev = await InventoryLedger.findByPk(idem.row.response_id, { transaction: t });
        await t.commit();
        return res.status(200).json({ ok: true, idempotent_replay: true, ledger: prev });
      }

      // Lock & validate availability in DAMAGED
      const damagedAvail = await getAvailableDamaged({ product_id, variant_id, location_id }, t);
      if (damagedAvail + 1e-9 < qty) {
        throw Object.assign(
          new Error(`Insufficient DAMAGED qty. Available: ${damagedAvail}`),
          { status: 400 }
        );
      }

      // Decrement offhand totals & DAMAGED bucket
      await bumpBalance(
        { product_id, variant_id, location_id, bucket_code: 'DAMAGED', delta: -qty },
        t
      );
      await bumpBucket(
        { product_id, variant_id, location_id, bucket_code: 'DAMAGED', delta: -qty },
        t
      );

      // Create ledger (OUT/SCRAP) and store attachment URL in ref_id
      const ledger = await InventoryLedger.create(
        {
          product_id,
          variant_id,
          qty_signed_nos: -qty,
          movement_type: 'OUT',
          reason_code: 'SCRAP',
          status_flag: 'DAMAGED',
          from_location_id: location_id,
          to_location_id: null,
          ref_type: 'MANUAL',
        ref_id: null,                               // ← leave BIGINT empty
  note: buildNoteJSON(reason, attKey),        // ← store {reason, att_key}
          user_id,
          createdAt: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
        { transaction: t }
      );

      // Return fresh balances
      const newBal = await InventoryBalance.findOne({
        where: { product_id, variant_id: variant_id ?? null, location_id },
        transaction: t,
      });
      const newBucket = await InventoryStatusBucket.findOne({
        where: { product_id, variant_id: variant_id ?? null, location_id, bucket_code: 'DAMAGED' },
        transaction: t,
      });

      await idem.row.update(
        {
          response_table: InventoryLedger.getTableName ? InventoryLedger.getTableName() : 'InventoryLedgers',
          response_id: ledger.id,
        },
        { transaction: t }
      );

      await t.commit();
      return res.status(201).json({
        ok: true,
        ledger_id: ledger.id,
        attachment_url: attUrl,       // 👈 echo back for client
        new_balances: {
          on_hand_nos: Number.parseFloat(newBal?.on_hand_nos || 0),
          offhand_nos: Number.parseFloat(newBal?.offhand_nos || 0),
          buckets: { DAMAGED: Number.parseFloat(newBucket?.qty_nos || 0) },
        },
      });
    } catch (e) {
      await t.rollback();
      if (!e.status) e.status = 500;
      throw e;
    }
  } catch (err) {
    res.status(err.status || 500).json({ ok: false, error: err.message || 'remove-damaged failed' });
  }
};