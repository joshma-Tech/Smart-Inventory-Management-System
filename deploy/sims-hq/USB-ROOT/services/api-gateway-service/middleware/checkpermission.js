// middleware/checkpermission.js
const checkPermission = (requiredPermission) => {
  return (req, res, next) => {
    const user = req.user;

    if (!user || !user.permissions) {
      return res.status(403).json({ error: 'Permissions not found' });
    }

    if (!user.permissions.includes(requiredPermission)) {
      return res.status(403).json({ error: `Access denied: missing '${requiredPermission}' permission` });
    }

    next();
  };
};

export default checkPermission;