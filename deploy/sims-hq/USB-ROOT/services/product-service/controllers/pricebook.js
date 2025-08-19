// services/product-service/controllers/pricebook.js
const { sequelize, Product, ProductVariant, ProductUom, Pricebook, Sequelize } = require('../models');
const { Op } = Sequelize;

const sendError = (res, s, m, extra={}) => res.status(s).json({ ok:false, message:m, ...extra });

exports.listForProduct = async (req, res) => {
  try {
    const product_id = parseInt(req.params.id, 10);
    const rows = await Pricebook.findAll({
      where: { product_id },
      order: [['variant_id','ASC'], ['sell_uom','ASC'], ['effective_from','DESC']]
    });
    res.json({ ok:true, data: rows });
  } catch (e) {
    console.error('pricebook.listForProduct', e);
    sendError(res, 500, 'Failed to fetch pricebook');
  }
};

exports.upsertForProduct = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const product_id = parseInt(req.params.id, 10);
    const prod = await Product.findByPk(product_id);
    if (!prod) { await t.rollback(); return sendError(res, 404, 'Product not found'); }

    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (!rows.length) { await t.rollback(); return sendError(res, 400, 'rows[] required'); }

    // validate basics
    for (const r of rows) {
      if (!r.sell_uom) { await t.rollback(); return sendError(res, 400, 'sell_uom required'); }
      if (r.base_price_excl == null || Number(r.base_price_excl) < 0) {
        await t.rollback(); return sendError(res, 400, 'base_price_excl must be >= 0');
      }
      if (!r.effective_from) { await t.rollback(); return sendError(res, 400, 'effective_from required'); }
      if (r.variant_id) {
        const v = await ProductVariant.count({ where: { id: r.variant_id, product_id } });
        if (!v) { await t.rollback(); return sendError(res, 400, `variant ${r.variant_id} does not belong to product`); }
      }
    }

    // replace strategy
    await Pricebook.destroy({ where: { product_id }, transaction: t });

    const payload = rows.map(r => ({
      product_id,
      variant_id: r.variant_id || null,
      sell_uom: r.sell_uom,
      base_price_excl: r.base_price_excl,
      effective_from: r.effective_from,
      has_mrp_sticker: !!r.has_mrp_sticker,
      loss_indicator_price: r.loss_indicator_price ?? null,
      target_margin_pct: r.target_margin_pct ?? null,
    }));

    await Pricebook.bulkCreate(payload, { transaction: t });

    await t.commit();
    res.json({ ok:true, saved: payload.length });
  } catch (e) {
    try { await t.rollback(); } catch(_) {}
    console.error('pricebook.upsertForProduct', e);
    sendError(res, 500, 'Failed to save pricebook');
  }
};