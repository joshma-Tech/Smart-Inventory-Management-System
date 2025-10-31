const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');

const P = require('../controllers/products');   // products controller
const M = require('../controllers/meta');       // ✅ DB-backed meta controller

// quick ping for testing
router.get('/products/ping', (_req, res) => res.json({ ok: true, where: '/products' }));

// catalogue + detail
router.get('/products', auth, P.list);
router.get('/products/count', auth, P.count)
router.get('/products/:id', auth, P.get);

// create / update / archive / publish
router.post('/products', auth, P.create);
router.put('/products/:id', auth, P.update);
router.delete('/products/:id', auth, P.archive);
router.post('/products/:id/publish', auth, P.publish);

// supplier links
router.get('/products/:id/suppliers', auth, P.getSuppliers);
router.put('/products/:id/suppliers', auth, P.setSuppliers);

// meta refs (departments/categories/brands) — now via DB models
router.get('/departments', auth, M.listDepartments);
router.post('/departments', auth, M.createDepartment);
router.get('/categories',  auth, M.listCategories);
router.post('/categories', auth, M.createCategory);
router.get('/brands',      auth, M.listBrands);
router.post('/brands',     auth, M.createBrand);

module.exports = router;