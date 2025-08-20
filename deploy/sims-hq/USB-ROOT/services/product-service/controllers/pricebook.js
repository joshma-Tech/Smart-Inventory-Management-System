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

const sendError = (res, s, m, extra = {}) => res.status(s).json({ ok: false, message: m, ...extra });

const to2 = (n) => Math.round(Number(n) * 100) / 100;
const isPosNum = (v) => v != null && !isNaN(v);

async function uomExistsForScope(product_id, variant_id, sell_uom, ProductUom) {
  // try variant-specific first
  const varCount = await ProductUom.count({ where: { product_id, variant_id: variant_id ?? null, sell_uom } });
  if (varCount > 0) return true;
  // then fall back to product-level
  const prodCount = await ProductUom.count({ where: { product_id, variant_id: null, sell_uom } });
  return prodCount > 0;
}

exports.listForProduct = async (req, res) => {
  try {
    const product_id = parseInt(req.params.id, 10);
    const rows = await Pricebook.findAll({
      where: { product_id },
      order: [['variant_id', 'ASC'], ['sell_uom', 'ASC'], ['effective_from', 'DESC']],
    });
    res.json({ ok: true, data: rows });
  } catch (e) {
    console.error('pricebook.listForProduct', e);
    sendError(res, 500, 'Failed to fetch pricebook');
  }
};

exports.upsertForProduct = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const product_id = parseInt(req.params.id, 10);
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

    // Ensure there is at least one UOM defined for this product (quick cache)
   // const uomRows = await ProductUom.findAll({
     // attributes: ['sell_uom'],
      //where: { product_id },
      //transaction: t,
    //});
    //const allowedUoms = new Set(uomRows.map((u) => u.sell_uom));
// ensure UOM exists for this scope (variant override or product-level)
const okUom = await uomExistsForScope(product_id, variant_id ?? null, sell_uom, ProductUom);
if (!okUom) {
  await t.rollback();
  return sendError(res, 400, `sell_uom "${sell_uom}" is not defined for this product/variant (define it in Product → UOMs)`);
}
    const gstRate = Number(prod.gst_rate || 0); // display cache for now; HSN versioning later

    let upserts = 0;

    for (const r of rows) {
      const variant_id = r.variant_id || null;
      const sell_uom = String(r.sell_uom || '').trim();
      const effective_from = String(r.effective_from || '').trim();
      const has_mrp_sticker = !!r.has_mrp_sticker;

      if (!sell_uom) {
        await t.rollback();
        return sendError(res, 400, 'sell_uom required');
      }
      if (!effective_from) {
        await t.rollback();
        return sendError(res, 400, 'effective_from required');
      }

      // Variant belongs to product?
      if (variant_id) {
        const v = await ProductVariant.count({
          where: { id: variant_id, product_id },
          transaction: t,
        });
        if (!v) {
          await t.rollback();
          return sendError(res, 400, `variant ${variant_id} does not belong to product`);
        }
      }

      // UOM must exist for this product (variant overrides will come later)
      if (!allowedUoms.has(sell_uom)) {
        await t.rollback();
        return sendError(res, 400, `UOM '${sell_uom}' is not defined for this product. Define in Product → UOMs first.`);
      }

      // Numbers
      let base = r.base_price_excl;
      let mrp = r.mrp_inclusive;

      if (!isPosNum(base) && !isPosNum(mrp)) {
        await t.rollback();
        return sendError(res, 400, 'Provide at least one of base_price_excl or mrp_inclusive');
      }

      // Compute missing one using gstRate
      const factor = 1 + (Number(gstRate) / 100);
      if (!isPosNum(base) && isPosNum(mrp)) {
        base = to2(Number(mrp) / factor);
      } else if (isPosNum(base) && !isPosNum(mrp)) {
        mrp = to2(Number(base) * factor);
      } else {
        // both present → normalize to 2 decimals but do not force-match
        base = to2(Number(base));
        mrp = isPosNum(mrp) ? to2(Number(mrp)) : null;
      }

      // Floor (loss indicator) price/%
      let floorPrice = r.loss_indicator_price;
      let floorPct = r.loss_indicator_pct;

      // If one side present, compute the other (requires MRP)
      if (isPosNum(mrp)) {
        if (isPosNum(floorPrice) && !isPosNum(floorPct)) {
          floorPct = to2(((Number(mrp) - Number(floorPrice)) / Number(mrp)) * 100);
        } else if (!isPosNum(floorPrice) && isPosNum(floorPct)) {
          floorPrice = to2(Number(mrp) * (1 - Number(floorPct) / 100));
        } else if (isPosNum(floorPrice) && isPosNum(floorPct)) {
          // normalize both
          floorPrice = to2(Number(floorPrice));
          floorPct = to2(Number(floorPct));
        }
        // Guard: floor cannot exceed MRP
        if (isPosNum(floorPrice) && Number(floorPrice) > Number(mrp)) {
          await t.rollback();
          return sendError(res, 400, 'loss_indicator_price cannot exceed mrp_inclusive');
        }
      } else {
        // No MRP (rare): keep whatever was provided, no % math possible
        floorPrice = isPosNum(floorPrice) ? to2(Number(floorPrice)) : null;
        floorPct = isPosNum(floorPct) ? to2(Number(floorPct)) : null;
      }

      const payload = {
        product_id,
        variant_id,
        sell_uom,
        base_price_excl: to2(Number(base)),
        mrp_inclusive: isPosNum(mrp) ? to2(Number(mrp)) : null,
        effective_from,
        has_mrp_sticker,
        loss_indicator_price: isPosNum(floorPrice) ? to2(Number(floorPrice)) : null,
        loss_indicator_pct: isPosNum(floorPct) ? to2(Number(floorPct)) : null,
        target_margin_pct: r.target_margin_pct != null ? to2(Number(r.target_margin_pct)) : null,
      };

      // Upsert on unique key (product_id, variant_id, sell_uom, effective_from)
      // Note: Sequelize upsert relies on a PK/unique index; we added it in the migration.
      await Pricebook.upsert(payload, { transaction: t });
      upserts += 1;
    }

    await t.commit();
    res.json({ ok: true, saved: upserts });
  } catch (e) {
    try { await t.rollback(); } catch (_) {}
    console.error('pricebook.upsertForProduct', e);
    // Unique violation → clearer message
    if (e?.name === 'SequelizeUniqueConstraintError') {
      return sendError(res, 409, 'A row already exists for this Variant/UOM/Effective date');
    }
    sendError(res, 500, 'Failed to save pricebook');
  }
};