// services/product-service/controllers/products.js
const {
  sequelize,
  Product,
  ProductVariant,
  ProductUom,
  Pricebook,
  HsnGstMap,
  ProductSupplierLink,
  Sequelize,
  Category,        // 👈 add
  Department,      // 👈 add
} = require('../models');

const { Op } = Sequelize;

// ---------- helpers ----------
function sendError(res, status, message, extra = {}) {
  return res.status(status).json({ ok: false, message, ...extra });
}
const isSixDigitHSN = v => typeof v === 'string' && /^\d{6}$/.test(v);

// normalize FK-like fields coming from the client; empty string → null
const normFk = (v) => (v === '' || v === undefined ? null : v);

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

// local YYYY-MM-DD (avoid UTC shift)
function ymdLocal(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function lookupGstRate(hsn_code, onDate = new Date()) {
  const d = ymdLocal(onDate);

  // try "as of" today
  let row = await HsnGstMap.findOne({
    where: {
      hsn_code: String(hsn_code),
      effective_from: { [Op.lte]: d },
      [Op.or]: [{ effective_to: null }, { effective_to: { [Op.gte]: d } }],
    },
    order: [['effective_from', 'DESC']],
  });

  // fallback: latest entry for that HSN
  if (!row) {
    row = await HsnGstMap.findOne({
      where: { hsn_code: String(hsn_code) },
      order: [['effective_from', 'DESC']],
    });
  }

  return row?.gst_rate ?? null;
}

// ---------- controllers ----------
exports.list = async (req, res) => {
  try {
    const { q, brand_id, category_id, department_id, barcode } = req.query; // ⬅️ include barcode
    const where = {};

    // 🔒 If barcode is present, ONLY filter by product.barcode (exact or prefix)
    if (barcode && String(barcode).trim() !== '') {
      const code = String(barcode).trim();
      where[Op.or] = [
        { barcode: code },
        { barcode: { [Op.like]: `${code}%` } },
      ];
    } else {
      // normal name/filters path
      if (q) where.name = { [Op.like]: `%${q}%` };
      if (brand_id) where.brand_id = brand_id;
      if (category_id) where.category_id = category_id;
      if (department_id) where.department_id = department_id;
    }

    const rows = await Product.findAll({
      where,
      order: [['id', 'DESC']],
      include: [
        { model: Category, as: 'category', attributes: ['id', 'name'] },
        { model: Department, as: 'department', attributes: ['id', 'name'] },
      ],
    });

    const data = rows.map(r => {
      const j = r.toJSON();
      return {
        ...j,
        category_name: j.category?.name ?? null,
        department_name: j.department?.name ?? null,
        department_names: j.department?.name ? [j.department.name] : [],
      };
    });

    res.json({ ok: true, data });
  } catch (e) {
    console.error('products.list error:', e);
    sendError(res, 500, 'Failed to list products');
  }
};
exports.get = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return sendError(res, 400, 'Invalid id');

    const prod = await Product.findByPk(id, {
      include: [
        { model: Category, as: 'category', attributes: ['id', 'name'] },
        { model: Department, as: 'department', attributes: ['id', 'name'] },
      ],
    });
    if (!prod) return sendError(res, 404, 'Product not found');

    const [variants, uoms, suppliers] = await Promise.all([
      ProductVariant.findAll({ where: { product_id: id }, order: [['id', 'ASC']] }),
      ProductUom.findAll({ where: { product_id: id }, order: [['id', 'ASC']] }),
      ProductSupplierLink.findAll({
        attributes: ['supplier_id', 'is_primary'],
        where: { product_id: id },
        order: [['id', 'ASC']],
      }),
    ]);

    const base = prod.toJSON();
    const data = {
      ...base,
      category_name: base.category?.name ?? null,
      department_name: base.department?.name ?? null,
      // keep an array flavor too, which your UI knows to read:
      department_names: base.department?.name ? [base.department.name] : [],

      variants,
      uoms,
      pricebook: [],   // unchanged in your code
      suppliers,
    };

    res.json({ ok: true, data });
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
      // size,            // REMOVED
      // product_group,   // REMOVED
      department_id,
      category_id,
      brand_id,
      hsn_code,
      // base_uom,        // REMOVED
    } = req.body || {};

    // normalize potential empty-string ids coming from the UI
    const depId = normFk(department_id);
    const catId = normFk(category_id);
    const brandId = normFk(brand_id);

    if (!name) return sendError(res, 400, 'name is required');
    if (!isSixDigitHSN(String(hsn_code || ''))) return sendError(res, 400, 'hsn_code must be 6 digits');

    // enforce NOT NULL foreign keys (step-1 selections)
    if (depId == null) return sendError(res, 400, 'department_id is required');
    if (catId == null) return sendError(res, 400, 'category_id is required');
    if (brandId == null) return sendError(res, 400, 'brand_id is required');

    // soft duplicate check (name+brand+category) → 409
    const dup = await Product.findOne({ where: { name, brand_id: brandId, category_id: catId } });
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

          department_id: depId,
          category_id: catId,
          brand_id: brandId,

          hsn_code: String(hsn_code),
          gst_rate,
          // base_uom: removed
          // size/product_group: removed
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

    // don't allow empty/whitespace to wipe fields on update
    if (typeof payload.barcode === 'string') {
      payload.barcode = payload.barcode.trim();
      if (payload.barcode === '') delete payload.barcode; // keep existing barcode
    }
    if (typeof payload.shortcut_code === 'string') {
      payload.shortcut_code = payload.shortcut_code.trim();
      if (payload.shortcut_code === '') payload.shortcut_code = null;
    }

    // if HSN changes, validate + refresh GST
    if (Object.prototype.hasOwnProperty.call(payload, 'hsn_code')) {
      const hc = String(payload.hsn_code || '');
      if (!isSixDigitHSN(hc)) return sendError(res, 400, 'hsn_code must be 6 digits');
      const rate = await lookupGstRate(hc, new Date());
      if (rate == null) return sendError(res, 400, 'GST rate not found for provided HSN code');
      payload.hsn_code = hc;
      payload.gst_rate = rate;
    }

    // prevent empty strings on nullable columns (keep only those that still exist)
    ['shortcut_code'].forEach(k => {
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
  res.json({ ok: true, message: 'Variant-level hide is active; product archive is not implemented.' });
};

exports.publish = async (_req, res) => {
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
    try { await t.rollback(); } catch (_) { }
    console.error('products.setSuppliers error:', e);
    sendError(res, 500, 'Failed to set suppliers');
  }
};

exports.count = async (req, res) => {
  try {
    const where = {}; // (optional) add filters later, e.g. status
    const total = await Product.count({ where });
    res.json({ ok: true, total });
  } catch (e) {
    console.error('products.count error:', e);
    res.status(500).json({ ok: false, message: 'Internal server error' });
  }
};