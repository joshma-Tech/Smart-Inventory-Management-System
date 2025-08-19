// services/product-service/routes/uoms.routes.js
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const U = require('../controllers/uoms');

// ping
router.get('/uoms/ping', (req, res) => res.json({ ok: true, where: '/uoms' }));

// list + upsert UOMs for a product
router.get('/products/:id/uoms', auth, U.listForProduct);
router.put('/products/:id/uoms', auth, U.upsertForProduct);

module.exports = router;