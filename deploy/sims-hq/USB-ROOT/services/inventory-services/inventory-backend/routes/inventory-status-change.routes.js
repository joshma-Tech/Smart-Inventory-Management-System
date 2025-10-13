// services/inventory-services/inventory-backend/routes/inventory-status-change.routes.js
'use strict';
const express = require('express');
const router = express.Router();
// ✅ correct
const changeStatusController = require('../controllers/change.status.controller');
router.get('/',        changeStatusController.list);
router.post('/',       changeStatusController.create);
router.put('/:id',     changeStatusController.update);
router.delete('/:id',  changeStatusController.remove);
router.get('/export',  changeStatusController.exportCSV);
module.exports = router;