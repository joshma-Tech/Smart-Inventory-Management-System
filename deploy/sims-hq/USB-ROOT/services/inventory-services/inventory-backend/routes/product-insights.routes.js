'use strict';
const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/product.analytics.controller');

router.get('/product-insights/topline', ctrl.topline);
router.get('/products/:product_id/insights', ctrl.insights);
router.get('/products/:product_id/report.pdf', ctrl.reportPdf);

module.exports = router;