// services/product-service/controllers/colors.js
const { Color, Sequelize } = require('../models');
const { Op } = Sequelize;

const sendError = (res, s, m, extra = {}) => res.status(s).json({ ok: false, message: m, ...extra });
const norm = (s) => (typeof s === 'string' ? s.trim() : s);
const normHex = (h) => {
  if (h == null || h === '') return null;
  const v = String(h).trim();
  if (!/^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(v)) return null; // 3 or 6 hex
  const clean = v.startsWith('#') ? v.slice(1) : v;
  return `#${clean.toUpperCase()}`;
};

exports.list = async (_req, res) => {
  try {
    const rows = await Color.findAll({ order: [['name', 'ASC']] });
    res.json({ ok: true, data: rows });
  } catch (e) {
    console.error('colors.list', e);
    sendError(res, 500, 'Failed to list colors');
  }
};

exports.create = async (req, res) => {
  try {
    let { name, hex } = req.body || {};
    name = norm(name);
    if (!name) return sendError(res, 400, 'name is required');

    if (hex !== undefined) {
      hex = normHex(hex);
      if (req.body.hex && !hex) return sendError(res, 400, 'hex must be 3 or 6 hex digits (e.g. #FF0000)');
    }

    const dup = await Color.findOne({
      where: Sequelize.where(Sequelize.fn('LOWER', Sequelize.col('name')), name.toLowerCase()),
    });
    if (dup) return sendError(res, 409, 'Color already exists');

    const row = await Color.create({ name, hex: hex || null });
    res.status(201).json({ ok: true, data: row });
  } catch (e) {
    console.error('colors.create', e);
    sendError(res, 500, 'Failed to create color');
  }
};

exports.update = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const row = await Color.findByPk(id);
    if (!row) return sendError(res, 404, 'Color not found');

    const patch = {};

    if (req.body.name !== undefined) {
      const name = norm(req.body.name);
      if (!name) return sendError(res, 400, 'name cannot be empty');

      if (name.toLowerCase() !== row.name.toLowerCase()) {
        const dup = await Color.findOne({
          where: {
            [Op.and]: [
              Sequelize.where(Sequelize.fn('LOWER', Sequelize.col('name')), name.toLowerCase()),
              { id: { [Op.ne]: row.id } },
            ],
          },
        });
        if (dup) return sendError(res, 409, 'Color already exists');
      }
      patch.name = name;
    }

    if (req.body.hex !== undefined) {
      const hex = normHex(req.body.hex);
      if (req.body.hex && !hex) return sendError(res, 400, 'hex must be 3 or 6 hex digits (e.g. #FF0000)');
      patch.hex = hex;
    }

    await row.update(patch);
    res.json({ ok: true, updated: 1 });
  } catch (e) {
    console.error('colors.update', e);
    sendError(res, 500, 'Failed to update color');
  }
};

exports.remove = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return sendError(res, 400, 'Invalid id');

    const deleted = await Color.destroy({ where: { id } });
    if (!deleted) return sendError(res, 404, 'Color not found');

    res.json({ ok: true, deleted });
  } catch (e) {
    console.error('colors.remove', e);
    sendError(res, 500, 'Failed to delete color');
  }
};

exports.delete = exports.remove;