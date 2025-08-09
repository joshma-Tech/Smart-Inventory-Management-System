// controllers/supplierController.js
const { Supplier, Sequelize } = require('../models');
const { Op } = Sequelize;

// CREATE  (POST /suppliers)
exports.create = async (req, res) => {
  try {
    if (!req.body.company_name) {
      return res.status(400).json({ error: 'company_name is required' });
    }
    const supplier = await Supplier.create(req.body);
    return res.status(201).json(supplier);
  } catch (err) {
    // Handle "email must be unique"
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'Email already exists' });
    }
    console.error('Create supplier failed:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// LIST  (GET /suppliers?q=&page=&limit=)
exports.list = async (req, res) => {
  try {
    const { q, page = 1, limit = 50 } = req.query;
    const where = q ? { company_name: { [Op.like]: `%${q}%` } } : {};

    const suppliers = await Supplier.findAll({
      where,
      order: [['createdAt', 'DESC']],
      offset: (Number(page) - 1) * Number(limit),
      limit: Number(limit),
    });
    return res.json(suppliers);
  } catch (err) {
    console.error('List suppliers failed:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// GET ONE  (GET /suppliers/:id)
exports.getOne = async (req, res) => {
  try {
    const supplier = await Supplier.findByPk(req.params.id);
    if (!supplier) return res.status(404).json({ error: 'Not found' });
    return res.json(supplier);
  } catch (err) {
    console.error('Get supplier failed:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// UPDATE  (PUT /suppliers/:id)
exports.update = async (req, res) => {
  try {
    const supplier = await Supplier.findByPk(req.params.id);
    if (!supplier) return res.status(404).json({ error: 'Not found' });
    await supplier.update(req.body);
    return res.json(supplier);
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'Email already exists' });
    }
    console.error('Update supplier failed:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// DELETE (hard)  (DELETE /suppliers/:id)
// (Later we can switch to soft-delete if Asif prefers)
exports.remove = async (req, res) => {
  try {
    const supplier = await Supplier.findByPk(req.params.id);
    if (!supplier) return res.status(404).json({ error: 'Not found' });
    await supplier.destroy();
    return res.status(204).send();
  } catch (err) {
    console.error('Delete supplier failed:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};