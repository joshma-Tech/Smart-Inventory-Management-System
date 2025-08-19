// services/product-service/controllers/uoms.js
const { Product, ProductUom, Sequelize } = require('../models');

const sendError = (res, s, m, extra={}) => res.status(s).json({ ok:false, message:m, ...extra });

exports.listForProduct = async (req, res) => {
  try {
    const product_id = parseInt(req.params.id, 10);
    const rows = await ProductUom.findAll({ where: { product_id }, order: [['id','ASC']] });
    res.json({ ok:true, data: rows });
  } catch (e) {
    console.error('uoms.listForProduct', e);
    sendError(res, 500, 'Failed to list UOMs');
  }
};

exports.upsertForProduct = async (req, res) => {
  const t = await ProductUom.sequelize.transaction();
  try {
    const product_id = parseInt(req.params.id, 10);
    const prod = await Product.findByPk(product_id);
    if (!prod) { await t.rollback(); return sendError(res, 404, 'Product not found'); }

    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (!rows.length) { await t.rollback(); return sendError(res, 400, 'rows[] required'); }

    // basic validation
    for (const r of rows) {
      if (!r.sell_uom) { await t.rollback(); return sendError(res, 400, 'sell_uom required'); }
      const f = Number(r.to_base_factor);
      if (!(f > 0)) { await t.rollback(); return sendError(res, 400, 'to_base_factor must be > 0'); }
    }

    await ProductUom.destroy({ where: { product_id }, transaction: t });

    const payload = rows.map(r => ({
      product_id,
      sell_uom: r.sell_uom,
      to_base_factor: r.to_base_factor,
      catch_weight: !!r.catch_weight,
      avg_piece_weight: r.avg_piece_weight ?? null,
    }));
    await ProductUom.bulkCreate(payload, { transaction: t });

    await t.commit();
    res.json({ ok:true, saved: payload.length });
  } catch (e) {
    try { await t.rollback(); } catch(_) {}
    console.error('uoms.upsertForProduct', e);
    sendError(res, 500, 'Failed to save UOMs');
  }
};