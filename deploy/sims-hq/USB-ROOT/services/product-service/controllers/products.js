// services/product-service/controllers/products.js (Sequelize)
const {
  sequelize,
  Product,
  ProductVariant,
  ProductUom,
  Pricebook,
  HsnGstMap,
  ProductSupplierLink,
  Sequelize,
} = require('../models');

const { Op } = Sequelize;

// ---------- helpers ----------
function sendError(res, status, message, extra = {}) {
  return res.status(status).json({ ok: false, message, ...extra });
}
const isSixDigitHSN = v => typeof v === 'string' && /^\d{6}$/.test(v);

function ean13Checksum12(d12) {
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const n = d12.charCodeAt(i) - 48;
    sum += (i % 2 === 0) ? n : n * 3;
  }
  const mod = sum % 10;
  return mod === 0 ? 0 : 10 - mod;
}
function genBarcode() {
  let d12 = String(Math.floor(Math.random() * 9) + 1);
  for (let i = 0; i < 11; i++) d12 += Math.floor(Math.random() * 10);
  return d12 + ean13Checksum12(d12);
}

async function lookupGstRate(hsn_code, onDate = new Date()) {
  const d = (onDate instanceof Date) ? onDate.toISOString().slice(0,10) : String(onDate).slice(0,10);
  const row = await HsnGstMap.findOne({
    where: {
      hsn_code: String(hsn_code),
      effective_from: { [Op.lte]: d },
      [Op.or]: [{ effective_to: null }, { effective_to: { [Op.gte]: d } }],
    },
    order: [['effective_from', 'DESC']],
  });
  return row?.gst_rate ?? null;
}

// ---------- controllers ----------
exports.list = async (req, res) => {
  try {
    const { q, brand_id, category_id, department_id } = req.query;
    const where = {};
    if (q) where.name = { [Op.like]: `%${q}%` };
    if (brand_id) where.brand_id = brand_id;
    if (category_id) where.category_id = category_id;
    if (department_id) where.department_id = department_id;

    const rows = await Product.findAll({ where, order: [['id', 'DESC']] });
    res.json({ ok: true, data: rows });
  } catch (e) {
    console.error('products.list error:', e);
    sendError(res, 500, 'Failed to list products');
  }
};

exports.get = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return sendError(res, 400, 'Invalid id');

    const prod = await Product.findByPk(id);
    if (!prod) return sendError(res, 404, 'Product not found');

    const [variants, uoms, prices, suppliers] = await Promise.all([
      ProductVariant.findAll({ where: { product_id: id }, order: [['id', 'ASC']] }),
      ProductUom.findAll({ where: { product_id: id }, order: [['id', 'ASC']] }),
     Pricebook.findAll({
  where: { product_id: id },
  order: [['variant_id','ASC'], ['sell_uom','ASC'], ['effective_from','DESC']],
}),
      ProductSupplierLink.findAll({
        attributes: ['supplier_id', 'is_primary'],
        where: { product_id: id },
        order: [['id', 'ASC']],
      }),
    ]);

    res.json({ ok: true, data: { ...prod.toJSON(), variants, uoms, pricebook: prices, suppliers } });
  } catch (e) {
    console.error('products.get error:', e);
    sendError(res, 500, 'Failed to fetch product');
  }
};

exports.create = async (req, res) => {
  try {
    const {
      name,
      barcode,
      shortcut_code,
      size,
      product_group,
      department_id,
      category_id,
      brand_id,
      hsn_code,
      base_uom,
    } = req.body || {};

    if (!name) return sendError(res, 400, 'name is required');
    if (!isSixDigitHSN(String(hsn_code || ''))) return sendError(res, 400, 'hsn_code must be 6 digits');

    // NEW: enforce NOT NULL foreign keys at API level
    if (department_id == null) return sendError(res, 400, 'department_id is required');
    if (category_id == null)  return sendError(res, 400, 'category_id is required');
    if (brand_id == null)     return sendError(res, 400, 'brand_id is required');

    // soft duplicate check (name+brand+category) → warn (409)
    const dup = await Product.findOne({ where: { name, brand_id, category_id } });
    if (dup) return sendError(res, 409, 'Possible duplicate (name+brand+category)', { duplicate_of: dup.id });

    const gst_rate = await lookupGstRate(String(hsn_code), new Date());
    if (gst_rate == null) return sendError(res, 400, 'GST rate not found for provided HSN code');

    let finalBarcode = (barcode || '').trim();
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        if (!finalBarcode) finalBarcode = genBarcode();
        const row = await Product.create({
          barcode: finalBarcode,
          name,
          shortcut_code: shortcut_code || null,
          size: size || null,
          product_group: product_group || null,

          // use ?? so valid 0/falsey numbers are not turned into null
          department_id: department_id ?? null,
          category_id:  category_id  ?? null,
          brand_id:     brand_id     ?? null,

          hsn_code: String(hsn_code),
          gst_rate,
          base_uom: base_uom || 'NOS',
        });
        return res.status(201).json({ ok: true, id: row.id, barcode: row.barcode });
      } catch (e) {
        // retry on unique barcode collision
        if (e.name === 'SequelizeUniqueConstraintError' && e.errors?.some(er => er.path === 'barcode')) {
          finalBarcode = '';
          continue;
        }
        throw e;
      }
    }
    return sendError(res, 500, 'Failed to generate unique barcode');
  } catch (e) {
    console.error('products.create error:', e);
    sendError(res, 500, 'Failed to create product');
  }
};

exports.update = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return sendError(res, 400, 'Invalid id');

    const prod = await Product.findByPk(id);
    if (!prod) return sendError(res, 404, 'Product not found');

    const payload = { ...req.body };

    // if HSN changes, validate + refresh GST
    if (payload.hasOwnProperty('hsn_code')) {
      const hc = String(payload.hsn_code || '');
      if (!isSixDigitHSN(hc)) return sendError(res, 400, 'hsn_code must be 6 digits');
      const rate = await lookupGstRate(hc, new Date());
      if (rate == null) return sendError(res, 400, 'GST rate not found for provided HSN code');
      payload.hsn_code = hc;
      payload.gst_rate = rate;
    }

    // prevent setting empty strings on nullable columns
    ['shortcut_code','size','product_group'].forEach(k => {
      if (payload[k] === '') payload[k] = null;
    });

    await prod.update(payload);
    res.json({ ok: true, updated: 1 });
  } catch (e) {
    if (e.name === 'SequelizeUniqueConstraintError') {
      return sendError(res, 409, 'Duplicate value (likely barcode or shortcut_code)');
    }
    console.error('products.update error:', e);
    sendError(res, 500, 'Failed to update product');
  }
};

exports.archive = async (_req, res) => {
  // You’re hiding at variant level; leave this as a no-op message.
  res.json({ ok: true, message: 'Variant-level hide is active; product archive is not implemented.' });
};

exports.publish = async (_req, res) => {
  // Placeholder (no Kafka right now)
  res.json({ ok: true, emitted: false });
};

// ---------- supplier links under product ----------
exports.getSuppliers = async (req, res) => {
  try {
    const product_id = parseInt(req.params.id, 10);
    if (!Number.isInteger(product_id)) return sendError(res, 400, 'Invalid id');

    const rows = await ProductSupplierLink.findAll({
      attributes: ['supplier_id', 'is_primary'],
      where: { product_id },
      order: [['id', 'ASC']],
    });
    res.json({ ok: true, data: rows });
  } catch (e) {
    console.error('products.getSuppliers error:', e);
    sendError(res, 500, 'Failed to fetch product suppliers');
  }
};

exports.setSuppliers = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const product_id = parseInt(req.params.id, 10);
    if (!Number.isInteger(product_id)) {
      await t.rollback();
      return sendError(res, 400, 'Invalid id');
    }

    const supplier_ids = Array.isArray(req.body?.supplier_ids) ? req.body.supplier_ids : [];
    const primary_id = req.body?.primary_id ?? null;

    await ProductSupplierLink.destroy({ where: { product_id }, transaction: t });

    if (supplier_ids.length) {
      const rows = supplier_ids.map(sid => ({
        product_id,
        supplier_id: sid,
        is_primary: Number(sid) === Number(primary_id),
      }));
      await ProductSupplierLink.bulkCreate(rows, { transaction: t });
    }

    await t.commit();
    res.json({ ok: true, saved: supplier_ids.length, primary_id: primary_id || null });
  } catch (e) {
    try { await t.rollback(); } catch (_) {}
    console.error('products.setSuppliers error:', e);
    sendError(res, 500, 'Failed to set suppliers');
  }
};