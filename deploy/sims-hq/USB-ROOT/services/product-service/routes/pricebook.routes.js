// services/product-service/routes/pricebook.routes.js
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const PB = require('../controllers/pricebook');

// ping
router.get('/pricebook/ping', (req, res) => res.json({ ok: true, where: '/pricebook' }));

// list current pricebook rows for a product (includes per-variant rows)
router.get('/products/:id/pricebook', auth, PB.listForProduct);

// upsert/replace pricebook rows for a product (send array of rows in body)
router.put('/products/:id/pricebook', auth, PB.upsertForProduct);


// enable/disable a price row
router.patch('/pricebook/:id/active', auth, PB.setActive);

// hard delete a price row
router.delete('/pricebook/:id', auth, PB.deleteRow);

module.exports = router;