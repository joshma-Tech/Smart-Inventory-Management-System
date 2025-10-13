'use strict';
const express = require('express');
const router = express.Router();

const inventoryMgmtController = require('../controllers/inventory-management.controller');

// View current stock (balances + status buckets)
router.get('/stock', inventoryMgmtController.getStock);

// Create transfer (move stock between locations)
router.post('/transfer', inventoryMgmtController.transferStock);

// View transfer history
router.get('/history', inventoryMgmtController.getHistory);

// Export stock/transfer report
router.get('/export', inventoryMgmtController.exportHistory);

// Map hierarchy
router.get('/map', inventoryMgmtController.getMapHierarchy);

// inventory-management.routes.js (or similar)
router.get('/sellable', inventoryMgmtController.getSellable);
module.exports = router;

// Fulfill a paid sale (greedy pick -> OUT ledgers)
router.post('/sales/fulfill', inventoryMgmtController.fulfillSale);