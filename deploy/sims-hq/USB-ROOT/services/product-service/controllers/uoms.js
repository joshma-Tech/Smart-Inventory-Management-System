// services/product-service/controllers/uoms.js
const { Product, ProductUom, ProductVariant, Sequelize } = require('../models');
const { Op } = Sequelize;

const sendError = (res, s, m, extra = {}) => res.status(s).json({ ok: false, message: m, ...extra });
const asInt = (v) => (v === null || v === undefined || v === '' ? null : parseInt(v, 10));
const toNum = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

/** Canonicalize UOM strings: trim, uppercase, map synonyms */
function normalizeUom(raw) {
  if (!raw) return '';
  let s = String(raw).trim().toUpperCase().replace(/\s+/g, ' ').replace(/\./g, '');

  // Common mappings
  const direct = {
    KG: 'KGS',
    KGS: 'KGS',
    KILO: 'KGS',
    KILOS: 'KGS',
    KILOGRAM: 'KGS',
    KILOGRAMS: 'KGS',

    PC: 'PCS',
    PCS: 'PCS',
    PIECE: 'PCS',
    PIECES: 'PCS',

    DOZ: 'DOZEN',
    DOZEN: 'DOZEN',

    'HALF DOZEN': 'HALF-DOZEN',
    'HALF-DOZEN': 'HALF-DOZEN',
    HALFDOZEN: 'HALF-DOZEN',

    PACK: 'PACK',
    PACKS: 'PACK',
    PKT: 'PACK',
    PACKET: 'PACK',

    CASE: 'CASE',
    CASES: 'CASE',
    CS: 'CASE',
    CARTON: 'CASE',
    CTN: 'CASE',

    BOX: 'BOX',
    BAG: 'BAG',
  };

  // Normalize exact or spaced tokens we care about
  if (direct[s]) return direct[s];

  // Fallthrough: keep as uppercase
  return s.replace(/\s+/g, '-');
}

/** Basic field validation */
function validateRowFields(row) {
  const sell_uom = normalizeUom(row.sell_uom);
  if (!sell_uom) return { ok: false, message: 'sell_uom required' };
  if (!/^[A-Z0-9._-]{2,16}$/.test(sell_uom)) return { ok: false, message: 'sell_uom must be 2–16 chars [A–Z 0–9 . _ -]' };

  const f = toNum(row.to_base_factor);
  if (!(f > 0)) return { ok: false, message: 'to_base_factor must be > 0' };

  const catch_weight = !!row.catch_weight;
  const apw = toNum(row.avg_piece_weight);
  if (apw != null && !(apw > 0)) return { ok: false, message: 'avg_piece_weight must be > 0 when provided' };

  return { ok: true, sell_uom, to_base_factor: f, catch_weight, avg_piece_weight: apw == null ? null : apw };
}

/** Variant belongs to product? */
async function ensureVariantScope(product_id, variant_id) {
  if (!variant_id) return true; // product-level scope
  const cnt = await ProductVariant.count({ where: { id: variant_id, product_id } });
  return cnt > 0;
}

/** GET /products/:id/uoms */
exports.listForProduct = async (req, res) => {
  try {
    const product_id = parseInt(req.params.id, 10);
    if (!Number.isInteger(product_id)) return sendError(res, 400, 'Invalid product id');

    const rows = await ProductUom.findAll({
      where: { product_id },
      order: [['variant_id', 'ASC'], ['sell_uom', 'ASC'], ['id', 'ASC']],
    });

    res.json({ ok: true, data: rows });
  } catch (e) {
    console.error('uoms.listForProduct', e);
    sendError(res, 500, 'Failed to list UOMs');
  }
};

/**
 * PUT /products/:id/uoms
 * Body:
 * {
 *   rows: [
 *     { variant_id: null|number, sell_uom, to_base_factor, catch_weight?, avg_piece_weight? },
 *     ...
 *   ],
 *   // optional: restrict replacement to a single scope (null = product-level)
 *   replace_scope: null | number
 * }
 *
 * Behavior:
 * - Normalizes UOMs.
 * - Validates >0 factors.
 * - Ensures variant belongs to product.
 * - Replaces ONLY the targeted scope(s):
 *    - If replace_scope is provided → replace that scope.
 *    - Else → replace each scope present in rows (scoped, not full product wipe).
 */
exports.upsertForProduct = async (req, res) => {
  const t = await ProductUom.sequelize.transaction();
  try {
    const product_id = parseInt(req.params.id, 10);
    if (!Number.isInteger(product_id)) {
      await t.rollback();
      return sendError(res, 400, 'Invalid product id');
    }

    // Ensure product exists
    const prod = await Product.findByPk(product_id, { transaction: t });
    if (!prod) {
      await t.rollback();
      return sendError(res, 404, 'Product not found');
    }

    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (!rows.length && req.body?.replace_scope === undefined) {
      await t.rollback();
      return sendError(res, 400, 'rows[] required (or provide replace_scope to clear a scope)');
    }

    // Determine which scopes to replace
    const scopesToReplace = new Set();
    if (req.body?.replace_scope !== undefined) {
      const v = asInt(req.body.replace_scope);
      scopesToReplace.add(v); // can be null (product-level)
    } else {
      for (const r of rows) {
        scopesToReplace.add(asInt(r.variant_id));
      }
    }

    // Validate each row and prep payload
    const seen = new Set(); // detect duplicates in the same payload: `${scopeKey}::${sell_uom}`
    const payload = [];

    for (const r of rows) {
      const variant_id = asInt(r.variant_id);
      const vrOk = await ensureVariantScope(product_id, variant_id);
      if (!vrOk) {
        await t.rollback();
        return sendError(res, 400, `variant_id ${variant_id} does not belong to product`);
      }

      const v = validateRowFields(r);
      if (!v.ok) {
        await t.rollback();
        return sendError(res, 400, v.message);
      }

      const scopeKey = variant_id == null ? 'NULL' : String(variant_id);
      const dupKey = `${scopeKey}::${v.sell_uom}`;
      if (seen.has(dupKey)) {
        await t.rollback();
        return sendError(res, 409, `Duplicate UOM "${v.sell_uom}" in the same scope`);
      }
      seen.add(dupKey);

      payload.push({
        product_id,
        variant_id,
        sell_uom: v.sell_uom,
        to_base_factor: v.to_base_factor,
        catch_weight: v.catch_weight,
        avg_piece_weight: v.avg_piece_weight,
      });
    }

    // Replace selected scope(s) only
    for (const scope of scopesToReplace.values()) {
      await ProductUom.destroy({
        where: { product_id, variant_id: scope == null ? null : scope },
        transaction: t,
      });
    }

    // Insert new rows (if any)
    let saved = 0;
    if (payload.length) {
      await ProductUom.bulkCreate(payload, { transaction: t });
      saved = payload.length;
    }

    await t.commit();
    res.json({ ok: true, saved, scopes_replaced: Array.from(scopesToReplace.values()) });
  } catch (e) {
    try { await t.rollback(); } catch (_) {}
    console.error('uoms.upsertForProduct', e);

    if (e?.name === 'SequelizeUniqueConstraintError') {
      // Covers DB-level unique (product_id, variant_id, sell_uom)
      return sendError(res, 409, 'Duplicate UOM for the same variant scope');
    }

    sendError(res, 500, 'Failed to save UOMs');
  }
};