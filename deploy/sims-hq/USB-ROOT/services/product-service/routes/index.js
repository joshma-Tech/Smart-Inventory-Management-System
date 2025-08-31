// services/product-service/routes/index.js
const express = require('express');
const router = express.Router();

// quick health
router.get('/health', (_req, res) => res.json({ ok: true, service: 'product-service' }));

// mount resource routers (each file defines full paths)
router.use('/', require('./products.routes'));
router.use('/', require('./variants.routes'));
router.use('/', require('./uoms.routes'));
router.use('/', require('./pricebook.routes'));
router.use('/', require('./hsn.routes'));
router.use('/', require('./colors.routes')); 
router.use('/', require('./product-suppliers.routes'));

module.exports = router;