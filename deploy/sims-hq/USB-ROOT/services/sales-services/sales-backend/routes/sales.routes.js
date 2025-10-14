// routes/sales.routes.js
const express = require('express');
const router = express.Router();

// Controllers (keep these paths in your project)
const Header   = require('../controllers/sales/header');
const Lines    = require('../controllers/sales/lines');
const Charges  = require('../controllers/sales/charges');
const Tax      = require('../controllers/sales/tax');
const Receipts = require('../controllers/sales/receipts');

// ───────────────────────── VIEW / EXPORT ─────────────────────────
router.get('/', Header.list);                    // list with filters (status/date/search)
+router.get('/metrics/paid', Header.metricsPaid);
router.get('/metrics/paid-series', Header.metricsPaidSeries);
router.get('/export', Header.exportList);        // export filtered list (CSV/PDF)
router.get('/:id', Header.getOne);               // full bill (optionally include lines/charges/receipts)
router.get('/:id/export', Header.exportOne);     // export single bill
router.get('/:id/tax-breakup', Tax.getTaxBreakup);
// ───── LIST child resources ─────
router.get('/:id/lines',    Lines.listLines);
router.get('/:id/charges',  Charges.listCharges);
router.get('/:id/receipts', Receipts.listReceipts);
// ───────────────────────── CREATE ─────────────────────────
router.post('/', Header.create);                 // create quotation or unpaid (based on intent)
router.post('/:id/lines', Lines.addLine);
router.post('/:id/charges', Charges.addCharge);
router.post('/:id/receipts', Receipts.addReceipt); // mark payment (creates receipt, can flip to paid)

// ───────────────────────── UPDATE ─────────────────────────
router.put('/:id', Header.update);               // edit header/status (quotation↔unpaid etc.)
router.put('/:id/lines/:lineId', Lines.updateLine);
router.put('/:id/charges/:chargeId', Charges.updateCharge);
router.post('/:id/recompute', Tax.recompute);    // optional explicit recompute (lines/charges already soft-recompute)

// ───────────────────────── DELETE ─────────────────────────
router.delete('/:id', Header.remove);            // only if quotation
router.delete('/:id/lines/:lineId', Lines.removeLine);
router.delete('/:id/charges/:chargeId', Charges.removeCharge);
router.delete('/:id/receipts/:rid', Receipts.removeReceipt); // allowed by your policy (e.g., if not fully paid)

module.exports = router;

/*
Mount in your app:
  const salesRoutes = require('./routes/sales.routes');
  app.use('/api/sales-bills', salesRoutes);

Permission mapping (single resource in Designation UI):
  sales_bills.view    → all GETs
  sales_bills.export  → GET /export & GET /:id/export
  sales_bills.create  → POST / (header) + POST /:id/(lines|charges)
  sales_bills.edit    → PUTs + POST /:id/recompute + POST /:id/receipts
  sales_bills.delete  → DELETEs (header/lines/charges/receipts)
*/