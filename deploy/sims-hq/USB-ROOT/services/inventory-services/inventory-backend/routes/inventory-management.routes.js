'use strict';

const express = require('express');
const router = express.Router();

const inventoryMgmtController = require('../controllers/inventory-management.controller');

// ─────────────────────────────────────────────
// Inventory Management Routes (Transfers / Stock)
// ─────────────────────────────────────────────

// View current stock (balances + status buckets)
router.get('/stock', inventoryMgmtController.getStock);

// Create transfer (move stock between locations)
router.post('/transfer', inventoryMgmtController.transferStock);

// View transfer history (lightweight audit log)
router.get('/history', inventoryMgmtController.getHistory);

// (Future) Export stock/transfer report
router.get('/export', inventoryMgmtController.exportHistory);

// (Optional – for map UI hierarchy)
router.get('/map', inventoryMgmtController.getMapHierarchy);

module.exports = router;

/* Mount in your app:
   const inventoryManagementRoutes = require('./routes/inventory-management.routes');
   app.use('/inventory/management', inventoryManagementRoutes);

   Permissions (granular → map to designations):
     inventory.management.view    → GET /stock, GET /history, GET /map
     inventory.management.create  → POST /transfer
     inventory.management.edit    → (future: PUT /transfer/:id, adjust transfers)
     inventory.management.delete  → (future: DELETE /transfer/:id)
     inventory.management.export  → GET /export

   Notes:
     • This layer is ONLY for ongoing stock management (transfers, queries, exports).
     • Putaway (receiving/opening) is separate: /inventory/putaway.
     • Internal tables (ledger, balances, status_buckets) are updated
       only by controllers, not exposed directly.
     • Keeps clean separation of responsibilities and future scalability.
*/