// services/product-service/controllers/hsn.js
const { HsnGstMap, Sequelize } = require('../models');
const { Op } = Sequelize;

const sendError = (res, s, m, extra={}) => res.status(s).json({ ok:false, message:m, ...extra });
const isSix = v => typeof v === 'string' && /^\d{6}$/.test(v);

exports.list = async (req, res) => {
  try {
    const { q } = req.query || {};
    const where = q
      ? { [Op.or]: [{ hsn_code: { [Op.like]: `%${q}%` } }, { description: { [Op.like]: `%${q}%` } }] }
      : {};
    const rows = await HsnGstMap.findAll({ where, order: [['hsn_code','ASC']] });
    res.json({ ok:true, data: rows });
  } catch (e) {
    console.error('hsn.list', e);
    sendError(res, 500, 'Failed to fetch HSN map');
  }
};

exports.getByHsn = async (req, res) => {
  try {
    const hsn = String(req.params.hsn || '');
    if (!isSix(hsn)) return sendError(res, 400, 'hsn must be 6 digits');
    const row = await HsnGstMap.findOne({ where: { hsn_code: hsn } });
    if (!row) return sendError(res, 404, 'HSN not found');
    res.json({ ok:true, data: row });
  } catch (e) {
    console.error('hsn.getByHsn', e);
    sendError(res, 500, 'Failed to fetch HSN');
  }
};

exports.create = async (req, res) => {
  try {
    const { hsn_code, gst_rate, description } = req.body || {};
    const h = String(hsn_code || '');
    if (!isSix(h)) return sendError(res, 400, 'hsn_code must be 6 digits');
    if (gst_rate == null) return sendError(res, 400, 'gst_rate required');

    const [row, created] = await HsnGstMap.findOrCreate({
      where: { hsn_code: h },
      defaults: { gst_rate, description: description || null },
    });

    if (!created) {
      await row.update({ gst_rate, description: description ?? row.description });
    }
    res.status(created ? 201 : 200).json({ ok:true, data: row, created });
  } catch (e) {
    console.error('hsn.create', e);
    sendError(res, 500, 'Failed to save HSN');
  }
};

exports.update = async (req, res) => {
  try {
    const h = String(req.params.hsn || '');
    if (!isSix(h)) return sendError(res, 400, 'hsn must be 6 digits');
    const row = await HsnGstMap.findOne({ where: { hsn_code: h } });
    if (!row) return sendError(res, 404, 'HSN not found');

    const payload = {};
    if (req.body.hasOwnProperty('gst_rate')) payload.gst_rate = req.body.gst_rate;
    if (req.body.hasOwnProperty('description')) payload.description = req.body.description ?? null;

    await row.update(payload);
    res.json({ ok:true, updated: 1 });
  } catch (e) {
    console.error('hsn.update', e);
    sendError(res, 500, 'Failed to update HSN');
  }
};

exports.remove = async (req, res) => {
  try {
    const h = String(req.params.hsn || '');
    if (!isSix(h)) return sendError(res, 400, 'hsn must be 6 digits');

    const deleted = await HsnGstMap.destroy({ where: { hsn_code: h } });
    if (!deleted) return sendError(res, 404, 'HSN not found');

    res.json({ ok:true, deleted: true });
  } catch (e) {
    // likely FK in products
    if (e.name === 'SequelizeForeignKeyConstraintError') {
      return sendError(res, 409, 'Cannot delete: HSN in use by products');
    }
    console.error('hsn.remove', e);
    sendError(res, 500, 'Failed to delete HSN');
  }
};