// services/product-service/controllers/product-suppliers.js
const { sequelize, Product, ProductSupplierLink } = require('../models');

const SUPPLIER_BASE =
  process.env.SUPPLIER_URL || 'http://supplier-backend:3220';
const sendError = (res, s, m, extra = {}) =>
  res.status(s).json({ ok: false, message: m, ...extra });

/** Ping supplier-service to ensure the supplier exists */
async function assertSupplierExists(req, supplier_id) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), 3000);
  try {
    const r = await fetch(`${SUPPLIER_BASE}/suppliers/${supplier_id}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: req.headers.authorization || '',
      },
      signal: ac.signal,
    });
    if (r.status === 200) return true;
    if (r.status === 404) {
      const j = await r.json().catch(() => ({}));
      throw Object.assign(new Error(j?.message || 'Supplier not found'), { status: 404 });
    }
    throw Object.assign(new Error('Supplier service error'), { status: 502 });
  } catch (e) {
    if (e.name === 'AbortError') {
      throw Object.assign(new Error('Supplier service timeout'), { status: 503 });
    }
    if (e.status) throw e;
    throw Object.assign(new Error('Supplier service unavailable'), { status: 503 });
  } finally {
    clearTimeout(t);
  }
}

/** GET /products/:id/suppliers */
exports.listForProduct = async (req, res) => {
  try {
    const product_id = Number(req.params.id);
    if (!Number.isInteger(product_id)) return sendError(res, 400, 'Invalid product id');

    const prod = await Product.findByPk(product_id);
    if (!prod) return sendError(res, 404, 'Product not found');

    const rows = await ProductSupplierLink.findAll({
      where: { product_id },
      order: [['is_primary', 'DESC'], ['supplier_id', 'ASC']],
    });

    res.json({ ok: true, data: rows });
  } catch (e) {
    console.error('product-suppliers.listForProduct', e);
    sendError(res, 500, 'Failed to fetch suppliers');
  }
};

/** POST /products/:id/suppliers  body: { supplier_id, is_primary?: boolean } */
exports.addLink = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const product_id = Number(req.params.id);
    const supplier_id = Number(req.body?.supplier_id);
    const makePrimary = !!req.body?.is_primary;

    if (!Number.isInteger(product_id)) { await t.rollback(); return sendError(res, 400, 'Invalid product id'); }
    if (!Number.isInteger(supplier_id)) { await t.rollback(); return sendError(res, 400, 'supplier_id required'); }

    // Ensure product exists
    const prod = await Product.findByPk(product_id, { transaction: t });
    if (!prod) { await t.rollback(); return sendError(res, 404, 'Product not found'); }

    // Validate supplier exists in supplier-service
    try {
      await assertSupplierExists(req, supplier_id);
    } catch (e) {
      await t.rollback();
      return sendError(res, e.status || 503, e.message || 'Supplier validation failed');
    }

    // Unique pair
    let link = await ProductSupplierLink.findOne({
      where: { product_id, supplier_id },
      transaction: t,
    });

    if (!link) {
      link = await ProductSupplierLink.create(
        { product_id, supplier_id, is_primary: false, locked_by_po: false },
        { transaction: t }
      );
    }

    if (makePrimary) {
      await ProductSupplierLink.update(
        { is_primary: false },
        { where: { product_id }, transaction: t }
      );
      await link.update({ is_primary: true }, { transaction: t });
    }

    await t.commit();
    res.json({ ok: true, data: link });
  } catch (e) {
    try { await t.rollback(); } catch {}
    if (e?.name === 'SequelizeUniqueConstraintError') {
      return sendError(res, 409, 'Supplier already linked to this product');
    }
    console.error('product-suppliers.addLink', e);
    sendError(res, 500, 'Failed to add supplier link');
  }
};

/** DELETE /products/:id/suppliers/:supplierId */
exports.removeLink = async (req, res) => {
  try {
    const product_id = Number(req.params.id);
    const supplier_id = Number(req.params.supplierId);
    if (!Number.isInteger(product_id) || !Number.isInteger(supplier_id)) {
      return sendError(res, 400, 'Invalid ids');
    }

    const link = await ProductSupplierLink.findOne({ where: { product_id, supplier_id } });
    if (!link) return sendError(res, 404, 'Link not found');
    if (link.locked_by_po) return sendError(res, 409, 'This link was created via a confirmed PO and cannot be deleted');

    await link.destroy();
    res.json({ ok: true, deleted: 1 });
  } catch (e) {
    console.error('product-suppliers.removeLink', e);
    sendError(res, 500, 'Failed to remove supplier link');
  }
};

/** POST /products/:id/suppliers/:supplierId/primary */
exports.setPrimary = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const product_id = Number(req.params.id);
    const supplier_id = Number(req.params.supplierId);
    if (!Number.isInteger(product_id) || !Number.isInteger(supplier_id)) {
      await t.rollback(); return sendError(res, 400, 'Invalid ids');
    }

    const link = await ProductSupplierLink.findOne({
      where: { product_id, supplier_id },
      transaction: t,
    });
    if (!link) { await t.rollback(); return sendError(res, 404, 'Link not found'); }

    await ProductSupplierLink.update(
      { is_primary: false },
      { where: { product_id }, transaction: t }
    );
    await link.update({ is_primary: true }, { transaction: t });

    await t.commit();
    res.json({ ok: true });
  } catch (e) {
    try { await t.rollback(); } catch {}
    console.error('product-suppliers.setPrimary', e);
    sendError(res, 500, 'Failed to set primary supplier');
  }
};

/**
 * POST /products/:id/suppliers/:supplierId/confirm-link
 * Called by PO service on **confirmation** to auto-create+lock the link.
 */
exports.poConfirmLink = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const product_id = Number(req.params.id);
    const supplier_id = Number(req.params.supplierId);
    if (!Number.isInteger(product_id) || !Number.isInteger(supplier_id)) {
      await t.rollback(); return sendError(res, 400, 'Invalid ids');
    }

    // Validate supplier (avoid orphans)
    try {
      await assertSupplierExists(req, supplier_id);
    } catch (e) {
      await t.rollback();
      return sendError(res, e.status || 503, e.message || 'Supplier validation failed');
    }

    let link = await ProductSupplierLink.findOne({
      where: { product_id, supplier_id },
      transaction: t,
    });

    if (!link) {
      link = await ProductSupplierLink.create(
        { product_id, supplier_id, is_primary: false, locked_by_po: true },
        { transaction: t }
      );
    } else if (!link.locked_by_po) {
      await link.update({ locked_by_po: true }, { transaction: t });
    }

    await t.commit();
    res.json({ ok: true, data: link });
  } catch (e) {
    try { await t.rollback(); } catch {}
    console.error('product-suppliers.poConfirmLink', e);
    sendError(res, 500, 'Failed to confirm PO supplier link');
  }
};