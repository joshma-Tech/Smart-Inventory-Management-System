// services/product-service/routes/product-suppliers.routes.js
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const C = require('../controllers/product-suppliers');

// List suppliers for a product
router.get('/products/:id/suppliers', auth, C.listForProduct);

// Manually add a link (from Product page / Supplier page)
// body: { supplier_id, is_primary?: boolean }
router.post('/products/:id/suppliers', auth, C.addLink);

// Delete a link (blocked if locked_by_po)
router.delete('/products/:id/suppliers/:supplierId', auth, C.removeLink);

// Set primary supplier
router.post('/products/:id/suppliers/:supplierId/primary', auth, C.setPrimary);

// (Optional) PO confirmation hook to auto-create+lock link
router.post('/products/:id/suppliers/:supplierId/confirm-link', auth, C.poConfirmLink);

module.exports = router;