'use strict';
const express = require('express');
const router = express.Router();

// ⬅️ make sure the file name/casing matches exactly on disk
const RemoveDamagedCtrl = require('../controllers/Inventory-remove-damaged.controllers');

// POST  /inventory/remove-damaged
router.post('/', RemoveDamagedCtrl.removeDamaged);

module.exports = router;