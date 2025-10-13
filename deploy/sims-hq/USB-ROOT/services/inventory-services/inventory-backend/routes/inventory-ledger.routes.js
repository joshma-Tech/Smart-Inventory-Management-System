// services/inventory-services/inventory-backend/routes/inventory-ledger.routes.js
'use strict';
const express = require('express');
const router = express.Router();
const ledger = require('../controllers/inventory-ledger.controller');

// --- New endpoints used by gateway/frontend ---
router.get('/entries', ledger.list);     // list
router.get('/stats',   ledger.summary);  // KPIs
router.get('/export',  ledger.exportCSV);


// --- Optional: keep old aliases for compatibility ---

router.get('/summary',  ledger.summary);  // old
router.get('/',         ledger.list);     // old
router.get('/:id',     ledger.getById);

module.exports = router;