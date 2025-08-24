// services/product-service/routes/variants.routes.js
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const V = require('../controllers/variants');

// quick ping
router.get('/variants/ping', (req, res) => res.json({ ok: true, where: '/variants' }));

// create / update / toggle active
router.post('/variants', auth, V.create);
router.put('/variants/:id', auth, V.update);
router.put('/variants/:id/active', auth, V.toggleActive);
router.delete('/variants/:id', auth, V.remove);

// (optional) list variants for a product
router.get('/products/:id/variants', auth, V.listForProduct);

module.exports = router;