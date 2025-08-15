const { Department } = require('../models');

// GET /department/list
exports.getAllDepartments = async (_req, res) => {
  try {
    const rows = await Department.findAll({ order: [['name', 'ASC']] });
    res.json(rows);
  } catch (e) {
    res.status(500).json({ message: 'Failed to fetch departments', error: e.message });
  }
};

// POST /department/create  { name }
exports.createDepartment = async (req, res) => {
  try {
    const name = (req.body.name || '').trim();
    if (!name) return res.status(400).json({ message: 'name required' });

    const exists = await Department.findOne({ where: { name } });
    if (exists) return res.status(409).json({ message: 'Department already exists', data: exists });

    const row = await Department.create({ name });
    res.status(201).json(row);
  } catch (e) {
    res.status(500).json({ message: 'Failed to create department', error: e.message });
  }
};