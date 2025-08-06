const { User } = require('../models');
const bcrypt = require('bcrypt'); // To hash the password

// Create new user
exports.createUser = async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      designationId,
      departmentId,
      branchId,
      phoneNumber,
      email,
      dob,
      gender,
      username,
      password
    } = req.body;

    // Basic validation
    if (!firstName || !lastName || !designationId || !phoneNumber || !gender || !username || !password) {
      return res.status(400).json({ message: 'Required fields are missing' });
    }

    // Check if username already exists
    const existingUser = await User.findOne({ where: { username } });
    if (existingUser) {
      return res.status(409).json({ message: 'Username already taken' });
    }

    // Hash the password before saving
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create new user
    const newUser = await User.create({
      firstName,
      lastName,
      designationId,
      departmentId,
      branchId,
      phoneNumber,
      email,
      dob,
      gender,
      username,
      password: hashedPassword
    });

    return res.status(201).json({ success: true, data: newUser });

  } catch (error) {
    console.error('Error creating user:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

// Get all users
exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.findAll();
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching users', error: err.message });
  }
};

// Update user
exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // If password is being updated, hash it
    if (updateData.password) {
      updateData.password = await bcrypt.hash(updateData.password, 10);
    }

    const [updated] = await User.update(updateData, { where: { id } });

    if (!updated) {
      return res.status(404).json({ message: 'User not found or no changes made' });
    }

    res.json({ message: 'User updated successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Error updating user', error: err.message });
  }
};

// Delete user
exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await User.destroy({ where: { id } });

    if (!deleted) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ message: 'User deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Error deleting user', error: err.message });
  }
};