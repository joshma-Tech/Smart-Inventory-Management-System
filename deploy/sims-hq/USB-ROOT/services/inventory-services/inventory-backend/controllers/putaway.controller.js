// services/inventory-services/inventory-backend/controllers/putaway.controller.js
'use strict';

const crypto = require('crypto');
const { Sequelize, sequelize, IdempotencyKey, PutawayBatch, PutawaySplit, InventoryLedger, InventoryBalance, InventoryStatusBucket } = require('../models');

const { Op } = Sequelize;

/* ----------------------------- helpers ----------------------------- */
const T_BAL    = InventoryBalance.getTableName();        // 'InventoryBalances'
const T_BUCKET = InventoryStatusBucket.getTableName();   // 'InventoryStatusBuckets'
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
    case 'NORMAL':   return 'NORMAL';
    case 'DAMAGED':  return 'DAMAGED';
    case 'REJECTED': return 'REJECTED';
    case 'DEAD':     return 'DEAD';
    default:         return 'NORMAL'; // safe default
  }
};

/**
 * Reserve / fetch an idempotency slot.
 * If key already used, returns { replay: true, row }.
 * If new, returns { replay: false, row } and you must later update row.response_*.
 */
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
    // Unique hit → fetch previous
    if (err.name === 'SequelizeUniqueConstraintError') {
      const row = await IdempotencyKey.findOne({
        where: { scope, idempotency_key: idempotencyKey },
        transaction: t,
      });
      if (row && row.response_table && row.response_id) {
        return { replay: true, row };
      }
      // Key exists but no response saved yet → tell client to retry later
      throw Object.assign(new Error('Idempotency key is in-flight. Retry.'), { status: 409 });
    }
    throw err;
  }
}

/**
 * Apply deltas into inventory_balances and inventory_status_buckets atomically.
 * Assumes only IN movements for Put-away flows here.
 */
async function applyBalanceDeltas({ product_id, variant_id, location_id, qty_nos, status_flag }, t) {
    // Do not post to balances/buckets for REJECTED — rejected must never enter inventory.
if (String(status_flag || '').toUpperCase() === 'REJECTED') {
  return;
}
  const bucket_code = STATUS_TO_BUCKET(status_flag);
  const isNormal = bucket_code === 'NORMAL';
  const deltaOn  = isNormal ? qty_nos : 0;
  const deltaOff = isNormal ? 0 : qty_nos;

  // inventory_balances upsert & increment (same logic)
  const upsertBalancesSQL = `
    INSERT INTO ${T_BAL}
      (product_id, variant_id, location_id, on_hand_nos, offhand_nos, last_movement_at, updatedAt)
    VALUES
      (:product_id, :variant_id, :location_id, :deltaOn, :deltaOff, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON DUPLICATE KEY UPDATE
      on_hand_nos = on_hand_nos + VALUES(on_hand_nos),
      offhand_nos = offhand_nos + VALUES(offhand_nos),
      last_movement_at = CURRENT_TIMESTAMP,
      updatedAt = CURRENT_TIMESTAMP
  `;
  await sequelize.query(upsertBalancesSQL, {
    replacements: { product_id, variant_id, location_id, deltaOn, deltaOff },
    transaction: t,
  });

  // ALWAYS upsert the status bucket now (incl. NORMAL)
  const upsertBucketSQL = `
    INSERT INTO ${T_BUCKET}
      (product_id, variant_id, location_id, bucket_code, qty_nos, updatedAt)
    VALUES
      (:product_id, :variant_id, :location_id, :bucket_code, :qty_nos, CURRENT_TIMESTAMP)
    ON DUPLICATE KEY UPDATE
      qty_nos = qty_nos + VALUES(qty_nos),
      updatedAt = CURRENT_TIMESTAMP
  `;
  await sequelize.query(upsertBucketSQL, {
    replacements: { product_id, variant_id, location_id, bucket_code, qty_nos },
    transaction: t,
  });
}

/* ------------------------------ handlers ------------------------------ */

/**
 * POST /inventory/putaway/opening/commit
 * Body: {
 *   entries: [
 *     { product_id, variant_id, to_location_id, qty_nos, status, note, ts, user_id? }
 *   ],
 *   idempotency_key
 * }
 */
exports.commitOpening = async (req, res, next) => {
  const scope = 'PUTAWAY_OPENING';
  const { entries = [], idempotency_key } = req.body || {};

  try {
    if (!Array.isArray(entries) || entries.length === 0) {
      throw Object.assign(new Error('entries[] required'), { status: 400 });
    }

    // Validate single product/variant per batch for simplicity (UI is per-variant anyway)
    const pid = entries[0].product_id;
    const vid = entries[0].variant_id ?? null;
    for (const e of entries) {
      if (String(e.product_id) !== String(pid) || String(e.variant_id ?? '') !== String(vid ?? '')) {
        throw Object.assign(new Error('All entries must have same product_id and variant_id'), { status: 400 });
      }
    }

    const payloadHash = sha256({ scope, entries });
    const t = await sequelize.transaction();

    try {
      const idem = await beginIdempotency(scope, idempotency_key, payloadHash, t);
      if (idem.replay) {
        // Return previously created batch
        const prev = await PutawayBatch.findByPk(idem.row.response_id, {
          include: [{ model: PutawaySplit, as: 'splits' }],
          transaction: t,
        });
        await t.commit();
        return res.json({ ok: true, idempotent_replay: true, batch: prev });
      }

    // HARD STOP: opening already committed for this product+variant?
const dupCount = await PutawayBatch.count({
  where: { source_type: 'OPENING', product_id: pid, variant_id: vid, status: 'COMMITTED' },
  transaction: t,
});
if (dupCount > 0) {
  throw Object.assign(
    new Error('Opening stock already added for this product/variant. Use Adjustments.'),
    { status: 409 }
  );
}

      const totalNos = entries.reduce((s, e) => s + asDec(e.qty_nos), 0);
      if (totalNos <= 0) {
        throw Object.assign(new Error('Total qty_nos must be > 0'), { status: 400 });
      }

      // Create batch header (OPENING)
      const batch = await PutawayBatch.create({
        source_type: 'OPENING',
        source_id: null,
        product_id: pid,
        variant_id: vid,
        uom_original: 'NOS',
        qty_original: totalNos,
        avg_piece_weight_kg: null,
        qty_estimated_nos: totalNos,
        qty_confirmed_nos: totalNos,
        status: 'DRAFT',
        note: null,
        user_id: entries[0].user_id ?? null,
        idempotency_key: idempotency_key || null,
        //createdAt: Sequelize.literal('CURRENT_TIMESTAMP'),
        committed_at: null,
      }, { transaction: t });

      // Splits + ledger + balances
      const ledgerIds = [];
      for (const e of entries) {
        const rawStatus = String(e.status || 'NORMAL').toUpperCase();
if (rawStatus === 'REJECTED') {
  throw Object.assign(new Error('Rejected items cannot be put away into inventory. Return to supplier or cancel.'), { status: 400 });
}
const status_flag = toEnum(rawStatus, ['NORMAL', 'DAMAGED', 'DEAD'], 'NORMAL');
        const qty_nos = asDec(e.qty_nos);
        if (qty_nos <= 0) continue;

        // split
        const split = await PutawaySplit.create({
          batch_id: batch.id,
          to_location_id: e.to_location_id,
          qty_nos,
          status_flag,
          note: e.note || null,
          createdAt: Sequelize.literal('CURRENT_TIMESTAMP'),
        }, { transaction: t });

        // ledger (IN, OPENING)
        const led = await InventoryLedger.create({
          product_id: pid,
          variant_id: vid,
          qty_signed_nos: qty_nos,
          movement_type: 'IN',
          reason_code: 'OPENING',
          status_flag,
          from_location_id: null,
          to_location_id: e.to_location_id,
          ref_type: 'OPENING',
          ref_id: null,
          supplier_id: null,
          customer_id: null,
          sales_invoice_id: null,
          sales_return_id: null,
          putaway_batch_id: batch.id,
          note: e.note || null,
          user_id: entries[0].user_id ?? null,
          idempotency_key: null,
          createdAt: e.ts ? new Date(e.ts) : Sequelize.literal('CURRENT_TIMESTAMP'),
        }, { transaction: t });

        ledgerIds.push(led.id);

        // balances
        await applyBalanceDeltas({
          product_id: pid,
          variant_id: vid,
          location_id: e.to_location_id,
          qty_nos,
          status_flag,
        }, t);
      }

      // Commit batch
      await batch.update({
        status: 'COMMITTED',
        committed_at: Sequelize.literal('CURRENT_TIMESTAMP'),
      }, { transaction: t });

      // Save idem result
      await idem.row.update({
        response_table: 'putaway_batches',
        response_id: batch.id,
      }, { transaction: t });

      await t.commit();
      return res.json({ ok: true, batch_id: batch.id, ledger_ids: ledgerIds });
    } catch (e) {
      await t.rollback();
      throw e;
    }
  } catch (err) {
    if (!err.status) err.status = 500;
    next(err);
  }
};


// Check if OPENING stock already exists for a given product+variant
// POST /inventory/putaway/opening/check { product_id, variant_id }
exports.checkOpeningExists = async (req, res, next) => {
  try {
    const { product_id, variant_id = null } = req.body || {};
    if (!product_id) {
      return res.status(400).json({ ok: false, error: 'product_id required' });
    }

    const where = {
      source_type: 'OPENING',
      product_id,
      variant_id: variant_id ?? null,
      status: 'COMMITTED',
    };

    const count = await PutawayBatch.count({ where });
    return res.json({ ok: true, exists: count > 0, count });
  } catch (err) {
    next(err);
  }
};


// 501 helpers for not-yet-implemented endpoints
const notImplemented = (name) => (req, res) =>
  res.status(501).json({ ok: false, error: `${name} not implemented` });

exports.updateOpening       = notImplemented('updateOpening');
exports.deleteOpening       = notImplemented('deleteOpening');
exports.commitReceivingBulk = notImplemented('commitReceivingBulk');
exports.updateReceiving     = notImplemented('updateReceiving');
exports.deleteReceiving     = notImplemented('deleteReceiving');
exports.exportBatch         = notImplemented('exportBatch');
exports.listSplits          = notImplemented('listSplits');
exports.updateSplit         = notImplemented('updateSplit');
exports.deleteSplit         = notImplemented('deleteSplit');

/**
 * POST /inventory/putaway/receiving/:grn_line_id/commit
 * Body: {
 *   product_id, variant_id, supplier_id?, user_id?,
 *   source: { uom: 'NOS'|'KGS'|'DOZ', accepted_qty, avg_piece_weight_kg?, entered_nos? },
 *   splits: [ { to_location_id, qty_nos, status, note? }, ... ],
 *   idempotency_key
 * }
 */
exports.commitReceiving = async (req, res, next) => {
  const scope = 'PUTAWAY_RECEIVING';
  const grn_line_id = req.params.grn_line_id;

  try {
    const {
      product_id, variant_id = null, supplier_id = null, user_id = null,
      source = {}, splits = [], idempotency_key,
    } = req.body || {};

    if (!product_id) throw Object.assign(new Error('product_id required'), { status: 400 });
    if (!Array.isArray(splits) || splits.length === 0) {
      throw Object.assign(new Error('splits[] required'), { status: 400 });
    }

    const uom = toEnum(source.uom || 'NOS', ['NOS', 'KGS', 'DOZ'], 'NOS');
    const accepted_qty = asDec(source.accepted_qty);
    const avg_piece_weight_kg = source.avg_piece_weight_kg != null ? asDec(source.avg_piece_weight_kg) : null;
    const entered_nos = source.entered_nos != null ? asDec(source.entered_nos) : null;

    // derive estimated nos
    let qty_estimated_nos = null;
    if (uom === 'NOS') qty_estimated_nos = accepted_qty;
    else if (uom === 'KGS' && avg_piece_weight_kg && avg_piece_weight_kg > 0) {
      qty_estimated_nos = Math.floor(accepted_qty / avg_piece_weight_kg);
    } else if (uom === 'DOZ') {
      qty_estimated_nos = accepted_qty * 12;
    }

    const sumSplits = splits.reduce((s, x) => s + asDec(x.qty_nos), 0);
    const qty_confirmed_nos = entered_nos != null ? entered_nos : sumSplits;
    if (qty_confirmed_nos <= 0) {
      throw Object.assign(new Error('qty_confirmed_nos must be > 0'), { status: 400 });
    }
    if (sumSplits <= 0 || sumSplits > qty_confirmed_nos) {
      throw Object.assign(new Error('sum(splits.qty_nos) must be > 0 and ≤ qty_confirmed_nos'), { status: 400 });
    }

    const payloadHash = sha256({ scope, grn_line_id, product_id, variant_id, source, splits });
    const t = await sequelize.transaction();

    try {
      const idem = await beginIdempotency(scope, idempotency_key, payloadHash, t);
      if (idem.replay) {
        const prev = await PutawayBatch.findByPk(idem.row.response_id, {
          include: [{ model: PutawaySplit, as: 'splits' }],
          transaction: t,
        });
        await t.commit();
        return res.json({ ok: true, idempotent_replay: true, batch: prev });
      }


      // Create batch header (GRN)
      const batch = await PutawayBatch.create({
        source_type: 'GRN',
        source_id: grn_line_id,
        product_id,
        variant_id,
        uom_original: uom,
        qty_original: accepted_qty,
        avg_piece_weight_kg,
        qty_estimated_nos,
        qty_confirmed_nos,
        status: 'DRAFT',
        note: null,
        user_id,
        idempotency_key,
        createdAt: Sequelize.literal('CURRENT_TIMESTAMP'),
        committed_at: null,
      }, { transaction: t });

      // Splits + ledger + balances
      const ledgerIds = [];
      for (const s of splits) {
        const rawStatus = String(s.status || 'NORMAL').toUpperCase();
if (rawStatus === 'REJECTED') {
  throw Object.assign(new Error('Rejected items cannot be put away into inventory. Keep at receiving or return to supplier.'), { status: 400 });
}
const status_flag = toEnum(rawStatus, ['NORMAL', 'DAMAGED', 'DEAD'], 'NORMAL');
        const qty_nos = asDec(s.qty_nos);
        if (qty_nos <= 0) continue;

        await PutawaySplit.create({
          batch_id: batch.id,
          to_location_id: s.to_location_id,
          qty_nos,
          status_flag,
          note: s.note || null,
          createdAt: Sequelize.literal('CURRENT_TIMESTAMP'),
        }, { transaction: t });

        const led = await InventoryLedger.create({
          product_id,
          variant_id,
          qty_signed_nos: qty_nos,             // IN
          movement_type: 'IN',
          reason_code: 'RECEIVING',            // status_flag differentiates quality
          status_flag,
          from_location_id: null,
          to_location_id: s.to_location_id,
          ref_type: 'GRN',
          ref_id: grn_line_id,
          supplier_id,
          customer_id: null,
          sales_invoice_id: null,
          sales_return_id: null,
          putaway_batch_id: batch.id,
          note: s.note || null,
          user_id,
          idempotency_key: null,
          createdAt: Sequelize.literal('CURRENT_TIMESTAMP'),
        }, { transaction: t });

        ledgerIds.push(led.id);

        await applyBalanceDeltas({
          product_id,
          variant_id,
          location_id: s.to_location_id,
          qty_nos,
          status_flag,
        }, t);
      }

      // Commit batch
      await batch.update({
        status: 'COMMITTED',
        committed_at: Sequelize.literal('CURRENT_TIMESTAMP'),
      }, { transaction: t });

      // Save idem result
      await idem.row.update({
        response_table: 'putaway_batches',
        response_id: batch.id,
      }, { transaction: t });

      await t.commit();
      return res.json({ ok: true, batch_id: batch.id, ledger_ids: ledgerIds });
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
 * GET /inventory/putaway/batches?limit=50
 */
exports.listBatches = async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit || '50', 10) || 50, 1), 200);
    const rows = await PutawayBatch.findAll({
      order: [['id', 'DESC']],
      limit,
      include: [{ model: PutawaySplit, as: 'splits' }],
    });
    res.json({ ok: true, rows });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /inventory/putaway/batches/:id
 */
exports.getBatchById = async (req, res, next) => {
  try {
    const id = req.params.id;
    const batch = await PutawayBatch.findByPk(id, {
      include: [{ model: PutawaySplit, as: 'splits' }],
    });
    if (!batch) return res.status(404).json({ ok: false, error: 'Batch not found' });

    const ledger = await InventoryLedger.findAll({
      where: { putaway_batch_id: id },
      order: [['id', 'ASC']],
    });

    res.json({ ok: true, batch, ledger });
  } catch (err) {
    next(err);
  }
};