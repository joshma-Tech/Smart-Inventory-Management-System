// services/product-service/controllers/pricebook.js
const {
  sequelize,
  Product,
  ProductVariant,
  ProductUom,
  Pricebook,
  Sequelize,
} = require('../models');
const { Op } = Sequelize;

// --- UQC allow-list + normalizer (match uoms.js) ---
const ALLOWED_UQC = new Set(['NOS', 'KGS', 'MTR', 'DOZ']);
function normalizeUqc(raw) {
  if (!raw) return '';
  const s = String(raw).trim().toUpperCase().replace(/\s+/g, ' ').replace(/\./g, '');
  if (['PCS','PC','PIECE','PIECES','NOS'].includes(s)) return 'NOS';
  if (['KG','KGS','KILO','KILOS','KILOGRAM','KILOGRAMS'].includes(s)) return 'KGS';
  if (['M','MTR','METER','METRE','METERS','METRES'].includes(s)) return 'MTR';
  if (['DOZ','DOZEN'].includes(s)) return 'DOZ';
  return ''; // anything else (PACK/CASE/etc.) is rejected
}

/* ---------- utils ---------- */
const sendError = (res, s, m, extra = {}) => res.status(s).json({ ok: false, message: m, ...extra });
const to2 = (n) => Math.round(Number(n) * 100) / 100;
const isNum = (v) => v !== null && v !== undefined && v !== '' && !isNaN(v);

/** Variant belongs to product? */
async function ensureVariantScope(product_id, variant_id, t = null) {
  if (!variant_id) return true; // product-level scope
  const cnt = await ProductVariant.count({ where: { id: variant_id, product_id }, transaction: t || undefined });
  return cnt > 0;
}

/** Check if a sell_uom exists for given (product_id, variant_id) scope.
 *  Tries variant row first; falls back to product-level (variant_id = null).
 */
async function uomExistsForScope(product_id, variant_id, sell_uom, t = null) {
  const su = normalizeUqc(sell_uom);
  const whereVar = { product_id, variant_id: variant_id ?? null, sell_uom: su };
  const varCount = await ProductUom.count({ where: whereVar, transaction: t || undefined });
  if (varCount > 0) return true;

  const whereProd = { product_id, variant_id: null, sell_uom: su };
  const prodCount = await ProductUom.count({ where: whereProd, transaction: t || undefined });
  return prodCount > 0;
}

/** Given mrp and either floor₹ or floor%, return both (validated & rounded) */
function computeLossPair(mrp, floorInclusive, floorPct) {
  if (!isNum(mrp) || Number(mrp) < 0) return { ok: false, message: 'mrp_inclusive must be ≥ 0' };
  const M = to2(Number(mrp));

  let price = isNum(floorInclusive) ? Number(floorInclusive) : null;
  let pct   = isNum(floorPct) ? Number(floorPct) : null;

  if (price == null && pct == null) {
    return { ok: false, message: 'Provide loss_floor_inclusive or loss_floor_pct' };
  }

  if (pct != null) {
    if (pct < 0 || pct > 100) return { ok: false, message: 'loss_floor_pct must be between 0 and 100' };
    price = to2(M * (1 - pct / 100));
    pct   = to2(pct);
  } else {
    // price provided
    if (price < 0) return { ok: false, message: 'loss_floor_inclusive must be ≥ 0' };
    if (price > M) return { ok: false, message: 'loss_floor_inclusive cannot exceed mrp_inclusive' };
    price = to2(price);
    pct   = to2(((M - price) / M) * 100);
  }

  return { ok: true, mrp: M, price, pct };
}

/* ---------- controllers ---------- */

/** GET /products/:id/pricebook?active=1
 *  Returns rows for a product. Orders: variant_id, sell_uom, is_active desc, mrp desc.
 *  Also includes *derived* base_exclusive from current product.gst_rate (if present) for UI.
 */
exports.listForProduct = async (req, res) => {
  try {
    const product_id = parseInt(req.params.id, 10);
    if (!Number.isInteger(product_id)) return sendError(res, 400, 'Invalid product id');

    const prod = await Product.findByPk(product_id);
    if (!prod) return sendError(res, 404, 'Product not found');

    const onlyActive = String(req.query.active || '').toLowerCase();
    const where = { product_id };
    if (onlyActive === '1' || onlyActive === 'true') where.is_active = true;

    const rows = await Pricebook.findAll({
      where,
      order: [
        ['variant_id', 'ASC'],
        ['sell_uom', 'ASC'],
        ['is_active', 'DESC'],
        ['mrp_inclusive', 'DESC'],
        ['id', 'ASC'],
      ],
    });

    // derive base excl for UI (not stored)
    const gst = Number(prod.gst_rate || 0);
    const factor = 1 + (gst / 100);
    const data = rows.map(r => {
      const obj = r.toJSON();
      if (factor > 0) {
        obj.base_exclusive_derived = to2(Number(obj.mrp_inclusive || 0) / factor);
      }
      // also reflect computed floor %/₹ to be safe
      if (isNum(obj.mrp_inclusive)) {
        const pair = computeLossPair(obj.mrp_inclusive, obj.loss_floor_inclusive, obj.loss_floor_pct);
        if (pair.ok) {
          obj.loss_floor_inclusive = pair.price;
          obj.loss_floor_pct = pair.pct;
        }
      }
      return obj;
    });

    res.json({ ok: true, data, gst_rate: gst });
  } catch (e) {
    console.error('pricebook.listForProduct', e);
    sendError(res, 500, 'Failed to fetch pricebook');
  }
};

/** PUT /products/:id/pricebook
 *  Body: { rows: [{ variant_id|null, sell_uom, mrp_inclusive, loss_floor_inclusive?, loss_floor_pct?, is_active? }], apply_all?: boolean }
 *  - Validates scope + UOM presence.
 *  - If apply_all && variant_id==null → fan out to all variants that have this UOM (variant- or product-level).
 *  - Upsert on (product_id, variant_id, sell_uom, mrp_inclusive).
 */
exports.upsertForProduct = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const product_id = parseInt(req.params.id, 10);
    if (!Number.isInteger(product_id)) {
      await t.rollback();
      return sendError(res, 400, 'Invalid product id');
    }

    const prod = await Product.findByPk(product_id, { transaction: t });
    if (!prod) {
      await t.rollback();
      return sendError(res, 404, 'Product not found');
    }

    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (!rows.length) {
      await t.rollback();
      return sendError(res, 400, 'rows[] required');
    }

    const applyAll = !!req.body?.apply_all;

    // cache all variants + all UOMs for product (to expand apply_all efficiently)
    const [variants, allUoms] = await Promise.all([
      ProductVariant.findAll({ where: { product_id }, attributes: ['id'], transaction: t }),
      ProductUom.findAll({ where: { product_id }, attributes: ['variant_id', 'sell_uom'], transaction: t }),
    ]);
    const variantIds = variants.map(v => v.id);
    // Build lookups for UOM existence
    const uomByVariant = new Map(); // key: vid or 'NULL' → Set of sell_uom
    for (const r of allUoms) {
      const key = r.variant_id == null ? 'NULL' : String(r.variant_id);
      if (!uomByVariant.has(key)) uomByVariant.set(key, new Set());
      uomByVariant.get(key).add(r.sell_uom);
    }

    // Helper to decide if variant has UOM (variant-level OR falls back to product-level NULL)
    const variantHasUom = (vid, sell_uom) => {
      const setVar = uomByVariant.get(String(vid));
      if (setVar && setVar.has(sell_uom)) return true;
      const setNull = uomByVariant.get('NULL');
      return !!(setNull && setNull.has(sell_uom));
    };

    // Expand apply_all if requested
    let expanded = [];
    for (const r of rows) {
     const sell_uom = normalizeUqc(r.sell_uom);
if (!sell_uom || !ALLOWED_UQC.has(sell_uom)) {
  await t.rollback();
  return sendError(res, 400, 'sell_uom must be one of: NOS, KGS, MTR, DOZ');
}
      const baseRow = {
  sell_uom,
  mrp_inclusive: isNum(r.mrp_inclusive) ? Number(r.mrp_inclusive) : null,
  loss_floor_inclusive: isNum(r.loss_floor_inclusive) ? Number(r.loss_floor_inclusive) : null,
  loss_floor_pct: isNum(r.loss_floor_pct) ? Number(r.loss_floor_pct) : null,
  is_active: r.is_active == null ? true : !!r.is_active,
};

      if (!sell_uom) {
        await t.rollback();
        return sendError(res, 400, 'sell_uom required');
      }
      if (baseRow.mrp_inclusive == null) {
        await t.rollback();
        return sendError(res, 400, 'mrp_inclusive required');
      }

      // apply_all fan-out only when variant_id is null
      if (applyAll && (r.variant_id == null || r.variant_id === '')) {
        for (const vid of variantIds) {
          if (variantHasUom(vid, sell_uom)) {
            expanded.push({ ...baseRow, variant_id: vid });
          }
        }
      } else {
        const variant_id = isNum(r.variant_id) ? Number(r.variant_id) : null;
        expanded.push({ ...baseRow, variant_id });
      }
    }

    // Validate & upsert
    let upserts = 0;
    for (const r of expanded) {
      // scope checks
      const belongs = await ensureVariantScope(product_id, r.variant_id, t);
      if (!belongs) {
        await t.rollback();
        return sendError(res, 400, `variant ${r.variant_id} does not belong to product`);
      }
      const okUom = await uomExistsForScope(product_id, r.variant_id, r.sell_uom, t);
      if (!okUom) {
        await t.rollback();
        return sendError(res, 400, `sell_uom "${r.sell_uom}" is not defined for this product/variant (define it in Product → UOMs)`);
      }

      // loss floor pair
      const pair = computeLossPair(r.mrp_inclusive, r.loss_floor_inclusive, r.loss_floor_pct);
      if (!pair.ok) {
        await t.rollback();
        return sendError(res, 400, pair.message);
      }

      const payload = {
        product_id,
        variant_id: r.variant_id ?? null,
        sell_uom: r.sell_uom,
        mrp_inclusive: pair.mrp,
        loss_floor_inclusive: pair.price,
        loss_floor_pct: pair.pct,
        is_active: r.is_active === false ? false : true,
      };

      // Upsert on (product_id, variant_id, sell_uom, mrp_inclusive)
      await Pricebook.create(payload, { transaction: t });
      upserts += 1;
    }

    await t.commit();
    res.json({ ok: true, saved: upserts });
  } catch (e) {
    try { await t.rollback(); } catch (_) {}
    console.error('pricebook.upsertForProduct', e);
    if (e?.name === 'SequelizeUniqueConstraintError') {
      return sendError(res, 409, 'A row already exists for this Variant/UOM/MRP');
    }
    sendError(res, 500, 'Failed to save pricebook');
  }
};

/** PATCH /pricebook/:id/active  Body: { is_active: boolean } */
exports.setActive = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return sendError(res, 400, 'Invalid id');

    const row = await Pricebook.findByPk(id);
    if (!row) return sendError(res, 404, 'Row not found');

    const is_active = !!req.body?.is_active;
    row.is_active = is_active;
    await row.save();

    res.json({ ok: true, data: row });
  } catch (e) {
    console.error('pricebook.setActive', e);
    sendError(res, 500, 'Failed to update active flag');
  }
};

/** DELETE /pricebook/:id */
exports.deleteRow = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return sendError(res, 400, 'Invalid id');

    const del = await Pricebook.destroy({ where: { id } });
    if (!del) return sendError(res, 404, 'Row not found');

    res.json({ ok: true, deleted: del });
  } catch (e) {
    console.error('pricebook.deleteRow', e);
    sendError(res, 500, 'Failed to delete row');
  }
};