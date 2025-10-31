// services/supplier-service/supplier-backend/controllers/supplier.controllers.js
const { Op } = require('sequelize');
const { Supplier } = require('../models');

// tiny helper for consistent error responses
function sendError(res, status, message, extra = {}) {
  return res.status(status).json({ ok: false, message, ...extra });
}

// optional minimal check; model should still validate
function isValidAttachmentUrl(v) {
  if (!v) return true;
  return /^https?:\/\//i.test(v) || v.startsWith('/uploads/');
}

/**
 * POST /suppliers
 * body: company_name (req), email (req), optional fields…
 */
exports.createSupplier = async (req, res) => {
  try {
    const payload = { ...req.body };

    // quick guards
    if (!payload.company_name || !payload.email) {
      return sendError(res, 400, 'company_name and email are required');
    }
    if (payload.attachment_url && !isValidAttachmentUrl(payload.attachment_url)) {
      return sendError(res, 400, 'attachment_url must be an absolute URL or start with /uploads/');
    }

    // normalize email
    if (typeof payload.email === 'string') {
      payload.email = payload.email.trim().toLowerCase();
    }

    const created = await Supplier.create(payload);
    return res.status(201).json({ ok: true, data: created });
  } catch (err) {
    // duplicate email, enum errors, etc.
    if (err.name === 'SequelizeUniqueConstraintError') {
      return sendError(res, 409, 'Email already exists');
    }
    if (err.name === 'SequelizeValidationError') {
      return sendError(res, 400, 'Validation failed', {
        errors: err.errors?.map(e => ({ path: e.path, message: e.message })),
      });
    }
    console.error('createSupplier error:', err);
    return sendError(res, 500, 'Internal server error');
  }
};

/**
 * GET /suppliers
 * query: page=1, limit=10, q=searchText, status=active|inactive|pending
 */
exports.listSuppliers = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || '10', 10), 1), 100);
    const offset = (page - 1) * limit;

    const { q, status } = req.query;

    const where = {};
    if (status) where.status = status;

    if (q && q.trim()) {
      const needle = `%${q.trim()}%`;
      where[Op.or] = [
        { company_name: { [Op.like]: needle } },
        { email:        { [Op.like]: needle } },
        { city:         { [Op.like]: needle } },
        { country:      { [Op.like]: needle } },
      ];
    }

    const { rows, count } = await Supplier.findAndCountAll({
      where,
      limit,
      offset,
      order: [['createdAt', 'DESC']],
    });

    return res.json({
      ok: true,
      data: rows,
      page,
      limit,
      total: count,
      totalPages: Math.ceil(count / limit) || 1,
    });
  } catch (err) {
    console.error('listSuppliers error:', err);
    return sendError(res, 500, 'Internal server error');
  }
};

/**
 * GET /suppliers/:id
 */
exports.getSupplierById = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return sendError(res, 400, 'Invalid id');

    const supplier = await Supplier.findByPk(id);
    if (!supplier) return sendError(res, 404, 'Supplier not found');

    return res.json({ ok: true, data: supplier });
  } catch (err) {
    console.error('getSupplierById error:', err);
    return sendError(res, 500, 'Internal server error');
  }
};

/**
 * PUT /suppliers/:id
 */
exports.updateSupplier = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return sendError(res, 400, 'Invalid id');

    const payload = { ...req.body };

    if (payload.email && typeof payload.email === 'string') {
      payload.email = payload.email.trim().toLowerCase();
    }
    if (payload.attachment_url && !isValidAttachmentUrl(payload.attachment_url)) {
      return sendError(res, 400, 'attachment_url must be an absolute URL or start with /uploads/');
    }

    const supplier = await Supplier.findByPk(id);
    if (!supplier) return sendError(res, 404, 'Supplier not found');

    await supplier.update(payload);
    return res.json({ ok: true, data: supplier });
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      return sendError(res, 409, 'Email already exists');
    }
    if (err.name === 'SequelizeValidationError') {
      return sendError(res, 400, 'Validation failed', {
        errors: err.errors?.map(e => ({ path: e.path, message: e.message })),
      });
    }
    console.error('updateSupplier error:', err);
    return sendError(res, 500, 'Internal server error');
  }
};

/**
 * DELETE /suppliers/:id
 */
exports.deleteSupplier = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) return sendError(res, 400, 'Invalid id');

    const deleted = await Supplier.destroy({ where: { id } });
    if (!deleted) return sendError(res, 404, 'Supplier not found');

    return res.json({ ok: true, deleted: true });
  } catch (err) {
    console.error('deleteSupplier error:', err);
    return sendError(res, 500, 'Internal server error');
  }
};

exports.countSuppliers = async (req, res) => {
  try {
    const status = (req.query.status || '').trim(); // optional ?status=active
    const where = {};
    if (status) where.status = status;

    const total = await Supplier.count({ where });
    return res.json({ ok: true, total });
  } catch (err) {
    console.error('countSuppliers error:', err);
    return res.status(500).json({ ok: false, message: 'Internal server error' });
  }
};