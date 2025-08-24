// services/product-service/controllers/variants.js
const { Product, ProductVariant, Color, Sequelize } = require('../models');
const { Op } = Sequelize;

const sendError = (res, s, m, extra = {}) => res.status(s).json({ ok: false, message: m, ...extra });
const norm = (s) => (typeof s === 'string' ? s.trim() : s);
const parseJsonMaybe = (v) => {
  if (v == null) return null;
  if (typeof v === 'object') return v;
  if (typeof v === 'string' && v !== '') { try { return JSON.parse(v); } catch { return v; } }
  return v;
};

// Find a Color.id by name (case-insensitive). Returns null if not found.
const findColorIdByName = async (name) => {
  const n = norm(name);
  if (!n) return null;
  const row = await Color.findOne({
    where: Sequelize.where(
      Sequelize.fn('LOWER', Sequelize.col('name')),
      n.toLowerCase()
    ),
  });
  return row?.id || null;
};

// Build gateway URL from MinIO key
const GW_PREFIX = '/product/media/';
const buildUrl = (key) => GW_PREFIX + encodeURIComponent(norm(key));

// Prefer image_key; allow image_url fallback
const getImageUrlFromBody = (body) => {
  if (norm(body.image_key)) return buildUrl(body.image_key);
  if (norm(body.image_url)) return norm(body.image_url);
  return null;
};

// case-insensitive colour matcher
const ciColourWhere = (product_id, colour) => ({
  product_id,
  [Op.and]: [Sequelize.where(Sequelize.fn('LOWER', Sequelize.col('colour')), norm(colour).toLowerCase())],
});
const resolveColorId = async (maybeId, colourName) => {
  const idNum = Number(maybeId);
  if (Number.isFinite(idNum) && idNum > 0) return idNum;

  const name = (typeof colourName === 'string' ? colourName.trim() : '') || null;
  if (!name) return null;

  const row = await Color.findOne({
    where: Sequelize.where(
      Sequelize.fn('LOWER', Sequelize.col('name')),
      name.toLowerCase()
    ),
    attributes: ['id'],
  });
  return row ? row.id : null;
};


exports.listForProduct = async (req, res) => {
  try {
    const product_id = parseInt(req.params.id, 10);
    const rows = await ProductVariant.findAll({ where: { product_id }, order: [['id', 'ASC']] });
    res.json({ ok: true, data: rows });
  } catch (e) {
    console.error('variants.listForProduct', e);
    sendError(res, 500, 'Failed to list variants');
  }
};

exports.create = async (req, res) => {
  try {
    let { product_id, colour, description, dimensions } = req.body || {};
    product_id = Number(product_id);
    colour = norm(colour);
    if (!product_id || !colour) return sendError(res, 400, 'product_id and colour are required');

    const image_url = getImageUrlFromBody(req.body);
    if (!image_url) return sendError(res, 400, 'image_key (or image_url) is required');

    const prod = await Product.findByPk(product_id);
    if (!prod) return sendError(res, 404, 'Product not found');

    const exists = await ProductVariant.findOne({ where: ciColourWhere(product_id, colour) });
    if (exists) return sendError(res, 409, 'Variant colour already exists for this product');

    const color_id = await resolveColorId(req.body.color_id, colour);
    const row = await ProductVariant.create({
      product_id,
      colour,
      color_id,
      image_url,
      description: norm(description) || null,
      dimensions: parseJsonMaybe(dimensions),
    });

    res.status(201).json({ ok: true, data: row });
  } catch (e) {
    if (e.name === 'SequelizeUniqueConstraintError') {
      return sendError(res, 409, 'Variant colour already exists for this product');
    }
    console.error('variants.create', e);
    sendError(res, 500, 'Failed to create variant');
  }
};

exports.update = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const row = await ProductVariant.findByPk(id);
    if (!row) return sendError(res, 404, 'Variant not found');

    const payload = { ...req.body };

    if (payload.colour !== undefined) {
      if (!norm(payload.colour)) return sendError(res, 400, 'colour cannot be empty');
      const newColour = norm(payload.colour);
      if (newColour.toLowerCase() !== row.colour.toLowerCase()) {
        const dup = await ProductVariant.findOne({
          where: { ...ciColourWhere(row.product_id, newColour), id: { [Op.ne]: row.id } },
        });
        if (dup) return sendError(res, 409, 'Variant colour already exists for this product');
      }
      payload.colour = newColour;
     payload.color_id = await resolveColorId(payload.color_id, newColour);
  } else if (payload.color_id !== undefined) {
    // colour unchanged but client sent a color_id — normalize it
    payload.color_id = await resolveColorId(payload.color_id, row.colour);
   }
    

    if (payload.image_key !== undefined || payload.image_url !== undefined) {
      const newUrl = getImageUrlFromBody(payload);
      if (!newUrl) return sendError(res, 400, 'image_key (or image_url) required when changing image');
      payload.image_url = newUrl;
      delete payload.image_key;
    }

    if (payload.description !== undefined) payload.description = norm(payload.description) || null;
    if (payload.dimensions !== undefined) payload.dimensions = parseJsonMaybe(payload.dimensions);

    await row.update(payload);
    res.json({ ok: true, updated: 1 });
  } catch (e) {
    if (e.name === 'SequelizeUniqueConstraintError') {
      return sendError(res, 409, 'Variant colour already exists for this product');
    }
    console.error('variants.update', e);
    sendError(res, 500, 'Failed to update variant');
  }
};

exports.toggleActive = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const row = await ProductVariant.findByPk(id);
    if (!row) return sendError(res, 404, 'Variant not found');

    const next = typeof req.body?.is_active === 'boolean' ? req.body.is_active : !row.is_active;
    await row.update({ is_active: next });
    res.json({ ok: true, id: row.id, is_active: next });
  } catch (e) {
    console.error('variants.toggleActive', e);
    sendError(res, 500, 'Failed to toggle active');
  }




};

exports.remove = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return sendError(res, 400, 'Invalid id');

    const deleted = await ProductVariant.destroy({ where: { id } });
    if (!deleted) return sendError(res, 404, 'Variant not found');

    res.json({ ok: true, deleted });
  } catch (e) {
    console.error('variants.remove', e);
    sendError(res, 500, 'Failed to delete variant');
  }
};

// alias so routes can call V.delete
exports.delete = exports.remove;