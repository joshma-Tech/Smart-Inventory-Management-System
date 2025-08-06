const { Designation, User } = require('../models');

// Create a new designation
exports.createDesignation = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ message: 'Designation name is required' });

    const existing = await Designation.findOne({ where: { name } });
    if (existing) return res.status(409).json({ message: 'Designation already exists' });

    const newDesignation = await Designation.create({ name });
    res.status(201).json(newDesignation);
  } catch (err) {
    res.status(500).json({ message: 'Failed to create designation', error: err.message });
  }
};

// Get all designations
exports.getAllDesignations = async (req, res) => {
  try {
    const designations = await Designation.findAll({
      where: {}, // you can add filters like isActive: true if soft delete used
      order: [['id', 'ASC']]
    });
    res.json(designations);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch designations', error: err.message });
  }
};

// Update a designation
exports.updateDesignation = async (req, res) => {
  try {
    const { name } = req.body;
    const id = req.params.id;

    const designation = await Designation.findByPk(id);
    if (!designation) return res.status(404).json({ message: 'Designation not found' });

    designation.name = name || designation.name;
    await designation.save();

    res.json({ message: 'Designation updated successfully', designation });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update designation', error: err.message });
  }
};

// Disable (soft delete) a designation
exports.disableDesignation = async (req, res) => {
  try {
    const id = req.params.id;

    // Check if any users are linked to this designation
    const usersWithDesignation = await User.count({ where: { designationId: id } });
    if (usersWithDesignation > 0) {
      return res.status(400).json({ message: 'Cannot disable: Users are linked to this designation' });
    }

    // Soft delete logic (you can adjust based on your DB schema)
    await Designation.destroy({ where: { id } }); // OR mark `isActive: false` if field exists

    res.json({ message: 'Designation disabled successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to disable designation', error: err.message });
  }
};