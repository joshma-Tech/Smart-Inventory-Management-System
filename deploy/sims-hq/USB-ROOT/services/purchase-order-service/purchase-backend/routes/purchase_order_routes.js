// routes/purchase_order_routes.js
// routes/purchase_order_routes.js
const express = require('express');
const router = express.Router();

const Header = require('../controllers/purchaseOrders/header');
const Lines  = require('../controllers/purchaseOrders/lines');
const Charges= require('../controllers/purchaseOrders/charges');
const Files  = require('../controllers/purchaseOrders/attachments');
const Tax    = require('../controllers/purchaseOrders/tax');



// VIEW / EXPORT
router.get('/', Header.list);
router.get('/export', Header.exportList);
// METRICS / SERIES
router.get('/metrics/confirmed', Header.metricsConfirmed);
router.get('/series/confirmed',  Header.seriesConfirmed);
router.get('/:id', Header.getOne);
router.get('/:id/export', Header.exportOne);
router.get('/:id/tax-breakup', Tax.getTaxBreakup);

// CREATE
router.post('/', Header.create);
router.post('/:id/lines', Lines.addLine);
router.post('/:id/charges', Charges.addCharge);
router.post('/:id/attachments', Files.addAttachment);

// EDIT
router.put('/:id', Header.update);
router.put('/:id/lines/:lineId', Lines.updateLine);
router.put('/:id/charges/:chargeId', Charges.updateCharge);
router.put('/:id/attachments/:attId', Files.updateAttachment);
router.post('/:id/recompute', Tax.recompute);
router.post('/:id/confirm', Header.confirm);
router.post('/:id/cancel', Header.cancel);

// DELETE
router.delete('/:id', Header.remove);
router.delete('/:id/lines/:lineId', Lines.removeLine);
router.delete('/:id/charges/:chargeId', Charges.removeCharge);
router.delete('/:id/attachments/:attId', Files.removeAttachment);

module.exports = router;
/*
Mount in your app:
  const purchaseOrderRoutes = require('./routes/purchase_order_routes');
  app.use('/api/purchase-orders', purchaseOrderRoutes);

Permission mapping (single resource row in Designation UI):
  purchase_orders.view    → all GETs
  purchase_orders.create  → POST / (header) + POST /:id/(lines|charges|attachments)
  purchase_orders.edit    → PUTs + POST /:id/(recompute|confirm|cancel)
  purchase_orders.delete  → DELETEs
  purchase_orders.export  → GET /export & GET /:id/export
*/