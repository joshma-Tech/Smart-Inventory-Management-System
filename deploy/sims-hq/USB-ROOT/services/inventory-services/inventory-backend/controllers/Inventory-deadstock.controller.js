'use strict';

/**
 * Inventory-deadstock.controller.js
 * ---------------------------------
 * No routes by default. Exposes internal helpers to compute dead-stock flags
 * using the rollup table + rules, with verbose logs for easy tracing.
 *
 * You can optionally mount the debug handlers during dev if you want.
 */

const {
  Sequelize,
  InventoryDeadstockRollup,
  InventoryRule,
  InventoryBalance,
} = require('../models');
const { bumpVersion } = require('../lib/cache');  
const { Op } = Sequelize;

/* ----------------------- utils ----------------------- */
const asInt = (v) => (v == null || v === '' ? null : Number.parseInt(v, 10));
const daysBetween = (a, b) => Math.floor((a.getTime() - b.getTime()) / (24 * 60 * 60 * 1000));
const normVidForRollup = (v) => (v == null ? 0 : v); // our rollup uses 0 for "no variant"

/** Get effective rule: prefer variant-level, else product-level (variant_id IS NULL), active only */
async function fetchEffectiveRule(product_id, variant_id) {
  const pid = asInt(product_id);
  const vid = variant_id == null ? null : asInt(variant_id);

  // Try variant rule first
  const varRule = await InventoryRule.findOne({
    where: { product_id: pid, variant_id: vid, active: true },
    order: [['updatedAt', 'DESC'], ['id', 'DESC']],
  });
  if (varRule) return varRule;

  // Fallback: product-level (variant_id IS NULL)
  const prodRule = await InventoryRule.findOne({
    where: { product_id: pid, variant_id: null, active: true },
    order: [['updatedAt', 'DESC'], ['id', 'DESC']],
  });
  return prodRule || null;
}

/** Sum current sellable quantity (NORMAL → on_hand_nos) across all locations */
async function sumOnHandNormal(product_id, variant_id) {
  const pid = asInt(product_id);
  const vid = variant_id == null ? null : asInt(variant_id);
  const total = await InventoryBalance.sum('on_hand_nos', {
    where: { product_id: pid, variant_id: vid },
  });
  return Number(total || 0);
}

/** Read rollup; tolerate older rows that may have variant_id NULL */
async function fetchRollup(product_id, variant_id) {
  const pid = asInt(product_id);
  const vid0 = normVidForRollup(variant_id);
  const row = await InventoryDeadstockRollup.findOne({
    where: {
      product_id: pid,
      [Op.or]: [{ variant_id: vid0 }, { variant_id: null }], // tolerate legacy nulls
    },
  });
  return row || null;
}

/* ----------------------- core compute ----------------------- */
/**
 * Compute dead-stock flags for one (product, variant).
 * Returns an object with plenty of detail for the UI.
 */
async function computeDeadstockFlagsInternal({ product_id, variant_id }) {
  const now = new Date();
  const pid = asInt(product_id);
  const vid = variant_id == null ? null : asInt(variant_id);

  console.log(`[deadstock] ▶ compute for p=${pid}, v=${vid ?? '∅'}`);

  // 1) rule
  const rule = await fetchEffectiveRule(pid, vid);
  const deadDays = rule?.dead_stock_days ?? null;
  console.log(`[deadstock] rule:`, rule ? {
    id: rule.id,
    level: rule.variant_id == null ? 'product' : 'variant',
    dead_stock_days: deadDays
  } : 'none');

  // 2) if no dead-day rule, nothing to flag
  if (!deadDays || deadDays <= 0) {
    console.log('[deadstock] no dead_stock_days configured → not dead');
    return {
      product_id: pid,
      variant_id: vid,
      on_hand_nos: await sumOnHandNormal(pid, vid),
      rule_dead_stock_days: deadDays,
      anchor_type: null,
      anchor_at: null,
      age_days: null,
      is_dead: false,
      reason: 'NO_RULE',
    };
  }

  // 3) rollup
  const roll = await fetchRollup(pid, vid);
  console.log('[deadstock] rollup:', roll ? {
    last_in_at_normal: roll.last_in_at_normal,
    last_out_at_normal: roll.last_out_at_normal
  } : 'none');

  // Determine anchor:
  // - Prefer last external OUT if present; else last IN; else none.
  let anchorAt = null;
  let anchorType = null;
  if (roll?.last_out_at_normal) {
    anchorAt = new Date(roll.last_out_at_normal);
    anchorType = 'LAST_OUT';
  } else if (roll?.last_in_at_normal) {
    anchorAt = new Date(roll.last_in_at_normal);
    anchorType = 'LAST_IN';
  }

  if (!anchorAt) {
    console.log('[deadstock] no anchor timestamp → cannot be dead yet');
    return {
      product_id: pid,
      variant_id: vid,
      on_hand_nos: await sumOnHandNormal(pid, vid),
      rule_dead_stock_days: deadDays,
      anchor_type: null,
      anchor_at: null,
      age_days: null,
      is_dead: false,
      reason: 'NO_HISTORY',
    };
  }

  // 4) we only mark dead if there is sellable qty
  const onHand = await sumOnHandNormal(pid, vid);
  console.log(`[deadstock] on_hand_nos=${onHand}`);

  if (onHand <= 0) {
    console.log('[deadstock] no on-hand sellable qty → not dead');
    return {
      product_id: pid,
      variant_id: vid,
      on_hand_nos: onHand,
      rule_dead_stock_days: deadDays,
      anchor_type: anchorType,
      anchor_at: anchorAt,
      age_days: null,
      is_dead: false,
      reason: 'NO_STOCK',
    };
  }

  // 5) age & compare
  const age = daysBetween(now, anchorAt);
  const isDead = age >= deadDays;

  console.log(`[deadstock] anchor=${anchorType} @ ${anchorAt.toISOString()} | age_days=${age} | rule=${deadDays} → is_dead=${isDead}`);

  return {
    product_id: pid,
    variant_id: vid,
    on_hand_nos: onHand,
    rule_dead_stock_days: deadDays,
    anchor_type: anchorType,
    anchor_at: anchorAt,
    age_days: age,
    is_dead: isDead,
    reason: isDead ? 'AGE_EXCEEDED' : 'AGE_OK',
  };
}

/**
 * Bulk compute for an array of { product_id, variant_id? }.
 * Logs progress, returns results in the same order.
 */
async function bulkComputeDeadstockFlagsInternal(items = []) {
  console.log(`[deadstock] ▶ bulk compute ${items.length} items`);
  const out = [];
  for (const it of items) {
    try {
      out.push(await computeDeadstockFlagsInternal(it));
    } catch (e) {
      console.error('[deadstock] error on item', it, e?.message || e);
      out.push({
        product_id: asInt(it.product_id),
        variant_id: it.variant_id == null ? null : asInt(it.variant_id),
        error: e?.message || 'compute failed',
      });
    }
  }
  return out;
}

/* -------------------- optional debug handlers (not mounted) -------------------- */
/**
 * GET-style debug handler (NOT MOUNTED): ?product_id=&variant_id=
 * Only for local testing if you temporarily mount it.
 */
async function debugCompute(req, res, next) {
  try {
    const product_id = req.query.product_id;
    const variant_id = req.query.variant_id ?? null;
    const result = await computeDeadstockFlagsInternal({ product_id, variant_id });
    res.json({ ok: true, result });
  } catch (err) {
    next(err);
  }
}

/**
 * POST-style debug handler (NOT MOUNTED):
 * Body: { items: [ { product_id, variant_id? }, ... ] }
 */
async function debugBulk(req, res, next) {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const results = await bulkComputeDeadstockFlagsInternal(items);
    res.json({ ok: true, count: results.length, results });
  } catch (err) {
    next(err);
  }
}

/* ----------------------- exports ----------------------- */
// Internal (programmatic) helpers
exports.computeDeadstockFlagsInternal = computeDeadstockFlagsInternal;
exports.bulkComputeDeadstockFlagsInternal = bulkComputeDeadstockFlagsInternal;

// Optional debug handlers (use only if you wire routes during dev)
exports.debugCompute = debugCompute;
exports.debugBulk = debugBulk;
