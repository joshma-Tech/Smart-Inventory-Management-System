// controllers/supplierController.js
const { Supplier, Sequelize } = require('../models');
const { Op } = Sequelize;

// GET /suppliers
exports.list = async (req, res, next) => {
  try {
    const page  = Math.max(parseInt(req.query.page || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || '10', 10), 1), 100);
    const q = (req.query.q || '').trim();
    const where = {};
    if (q) {
      where[Op.or] = [
        { company_name: { [Op.like]: `%${q}%` } },
        { email:        { [Op.like]: `%${q}%` } },
      ];
    }
    const { rows, count } = await Supplier.findAndCountAll({
      where,
      offset: (page - 1) * limit,
      limit,
      order: [['createdAt', 'DESC']],
    });
    res.json({ data: rows, page, limit, total: count });
  } catch (err) { next(err); }
};

// GET /suppliers/:id
exports.getOne = async (req, res, next) => {
  try {
    const row = await Supplier.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: 'Not found' });
    res.json(row);
  } catch (err) { next(err); }
};

// POST /suppliers
exports.create = async (req, res, next) => {
  try {
    const row = await Supplier.create(req.body);
    res.status(201).json(row);
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError')
      return res.status(409).json({ error: 'Email already exists' });
    next(err);
  }
};

// PUT /suppliers/:id
exports.update = async (req, res, next) => {
  try {
    const row = await Supplier.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: 'Not found' });
    await row.update(req.body);
    res.json(row);
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError')
      return res.status(409).json({ error: 'Email already exists' });
    next(err);
  }
};

// DELETE /suppliers/:id
exports.remove = async (req, res, next) => {
  try {
    const n = await Supplier.destroy({ where: { id: req.params.id } });
    if (!n) return res.status(404).json({ error: 'Not found' });
    res.status(200).json({ deleted: true, id: Number(req.params.id) });
  } catch (err) { next(err); }
};