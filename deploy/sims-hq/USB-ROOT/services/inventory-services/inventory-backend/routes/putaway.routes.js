// routes/putaway.routes.js
'use strict';

const express = require('express');
const router = express.Router();
const Ctrl = require('../controllers/putaway.controller');

/** Base path (mounted in server.js/app.js as /inventory/putaway) */

/* -------- Opening Stock -------- */
// Create (commit) opening put-away
router.post('/opening/commit', Ctrl.commitOpening);            // create
// Edit / update an existing opening batch
router.put('/opening/:batch_id', Ctrl.updateOpening);          // edit
// Delete / cancel an opening batch
router.delete('/opening/:batch_id', Ctrl.deleteOpening);       // delete

/* -------- Receiving (GRN) -------- */
// Create (commit) receiving put-away for a GRN line
router.post('/receiving/:grn_line_id/commit', Ctrl.commitReceiving); // create
// Bulk commit (optional, keep for later)
router.post('/receiving/commit-bulk', Ctrl.commitReceivingBulk);     // create
// Update receiving put-away
router.put('/receiving/:batch_id', Ctrl.updateReceiving);            // edit
// Cancel/delete receiving put-away
router.delete('/receiving/:batch_id', Ctrl.deleteReceiving);         // delete

/* -------- Batches / Audit -------- */
// View list of batches
router.get('/batches', Ctrl.listBatches);                    // view
// View details of one batch (with splits)
router.get('/batches/:id', Ctrl.getBatchById);               // view
// Export batches (CSV/Excel/PDF)
router.get('/batches/:id/export', Ctrl.exportBatch);         // export

/* -------- Splits -------- */
// View splits for a batch
router.get('/batches/:id/splits', Ctrl.listSplits);          // view
// Edit a split (qty/status/location)
router.put('/splits/:id', Ctrl.updateSplit);                 // edit
// Delete a split
router.delete('/splits/:id', Ctrl.deleteSplit);              // delete

/* -------- Utility / Safety Checks -------- */
// Check if product+variant already has opening stock committed
router.post('/opening/check', Ctrl.checkOpeningExists);      // view (safety validation)

module.exports = router;

/* Mount in your app:
   const putawayRoutes = require('./routes/putaway.routes');
   app.use('/inventory/putaway', putawayRoutes);

   Permissions (granular → map to designations):
     inventory.putaway.view    → GET /batches, GET /batches/:id, GET /batches/:id/splits
     inventory.putaway.create  → POST /opening/commit, POST /receiving/:grn_line_id/commit, POST /receiving/commit-bulk
     inventory.putaway.edit    → PUT /opening/:batch_id, PUT /receiving/:batch_id, PUT /splits/:id
     inventory.putaway.delete  → DELETE /opening/:batch_id, DELETE /receiving/:batch_id, DELETE /splits/:id
     inventory.putaway.export  → GET /batches/:id/export

   Notes:
     • Utility routes (like /opening/check) are small helpers for UI validation.
     • Internal tables like inventory_ledger, inventory_balances, status_buckets
       are touched only by controllers; no public routes for them.
     • Keeps future growth (return put-away, transfers, adjustments) consistent.
*/