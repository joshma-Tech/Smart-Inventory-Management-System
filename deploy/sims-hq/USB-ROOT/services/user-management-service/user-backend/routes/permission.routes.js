const express = require('express');
const router = express.Router();
const permissionController = require('../controllers/permission.controller');
const auth = require('../middleware/auth');

// Permission routes
router.get('/all', auth, permissionController.getAllPermissions);
router.post('/assign', auth, permissionController.assignPermissionsToDesignation);
router.get('/designation/:id', auth, permissionController.getPermissionsByDesignationId);

module.exports = router;