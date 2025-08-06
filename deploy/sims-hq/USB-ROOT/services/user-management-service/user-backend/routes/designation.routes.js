const express = require('express');
const router = express.Router();
const designationController = require('../controllers/designation.controller');
const auth = require('../middleware/auth');

// Designation routes
router.post('/create', auth, designationController.createDesignation);
router.get('/list', auth, designationController.getAllDesignations);
router.put('/update/:id', auth, designationController.updateDesignation);
router.put('/disable/:id', auth, designationController.disableDesignation);

module.exports = router;