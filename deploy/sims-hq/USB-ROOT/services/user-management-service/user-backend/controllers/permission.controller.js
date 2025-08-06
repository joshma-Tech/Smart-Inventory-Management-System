const { Permission, Designation, DesignationPermission } = require('../models');

// ✅ Get all permissions
exports.getAllPermissions = async (req, res) => {
  try {
    const permissions = await Permission.findAll();
    res.json(permissions);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch permissions', error: err.message });
  }
};

// ✅ Get permissions by Designation ID (route: /designation/:id)
exports.getPermissionsByDesignationId = async (req, res) => {
  const { id } = req.params;

  try {
    const designation = await Designation.findByPk(id, {
      include: {
        model: Permission,
        through: { attributes: [] }
      }
    });

    if (!designation) {
      return res.status(404).json({ message: 'Designation not found' });
    }

    res.json(designation.Permissions);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching permissions', error: err.message });
  }
};

// ✅ Assign (update) permissions to a designation (route: /assign)
exports.assignPermissionsToDesignation = async (req, res) => {
  const { designationId, permissionIds } = req.body;

  if (!designationId || !Array.isArray(permissionIds)) {
    return res.status(400).json({ message: 'designationId and permissionIds[] required' });
  }

  try {
    // Clear old permissions
    await DesignationPermission.destroy({ where: { designationId } });

    // Add new permissions
    await Promise.all(
      permissionIds.map(permissionId =>
        DesignationPermission.create({ designationId, permissionId })
      )
    );

    res.json({ message: 'Permissions assigned successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Error assigning permissions', error: err.message });
  }
};