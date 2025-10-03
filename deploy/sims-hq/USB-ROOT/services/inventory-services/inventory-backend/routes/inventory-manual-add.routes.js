// services/inventory-services/inventory-backend/routes/inventory-manual-add.routes.js
'use strict';
const express = require('express');
const router = express.Router();

// Controller should expose: list, create, update, remove, exportCSV
const ManualAddCtrl = require('../controllers/manual.add.controller');




// ADD (create a manual add/remove adjustment)
// expects { op:'ADD'|'REMOVE', entries:[...], reason_code:'ADJUST', note, idempotency_key }
router.post('/', ManualAddCtrl.create);

{/*}
// READ (list all manual adjustments)
router.get('/', ManualAddCtrl.list);
// UPDATE (edit a manual adjustment row/record)
router.put('/:id', ManualAddCtrl.update);


// DELETE (void/cancel a manual adjustment)
router.delete('/:id', ManualAddCtrl.remove);

// EXPORT (CSV)
router.get('/export', ManualAddCtrl.exportCSV);*/}

module.exports = router;

