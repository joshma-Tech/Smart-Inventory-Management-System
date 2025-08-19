// services/product-service/routes/products.routes.js
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');       // same as your other services
const P = require('../controllers/products');     // implement these handlers next

// quick ping for testing
router.get('/products/ping', (req, res) => res.json({ ok: true, where: '/products' }));

// catalogue + detail
router.get('/products', auth, P.list);
router.get('/products/:id', auth, P.get);

// create / update / archive / publish
router.post('/products', auth, P.create);
router.put('/products/:id', auth, P.update);
router.delete('/products/:id', auth, P.archive);
router.post('/products/:id/publish', auth, P.publish);

// supplier links (keep junction table; simple endpoints)
router.get('/products/:id/suppliers', auth, P.getSuppliers);
router.put('/products/:id/suppliers', auth, P.setSuppliers);

module.exports = router;