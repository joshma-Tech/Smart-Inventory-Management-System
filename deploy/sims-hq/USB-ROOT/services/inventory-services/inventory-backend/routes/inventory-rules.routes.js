'use strict';
const express = require('express');
const router = express.Router();

// ✅ controller with 5 handlers: list, create, update, remove, exportCSV
const rulesController = require('../controllers/inventory.rules.controller');

router.get('/',        rulesController.list);        // read
router.get('/alerts/min',  rulesController.alertsMin);
router.get('/alerts/dead', rulesController.alertsDead);
router.post('/',       rulesController.create);      // create
router.put('/:id',     rulesController.update);      // update
router.delete('/:id',  rulesController.remove);      // delete
router.get('/export',  rulesController.exportCSV);   // export

router.get('/resolve',   rulesController.resolve);     // effective rule + flags
router.post('/evaluate', rulesController.bulkResolve); // bulk for tables

module.exports = router;