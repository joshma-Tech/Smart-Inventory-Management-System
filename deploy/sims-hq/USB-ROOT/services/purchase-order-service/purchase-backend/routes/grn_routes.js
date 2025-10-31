// routes/grn_routes.js
const express = require('express');
const router = express.Router();

const Header    = require('../controllers/grn/header');    // start/getOne/updateHeader/attach/finalize/cancel/exportOne
const Lines     = require('../controllers/grn/lines');      // listForGrn/addLine/updateLine/removeLine
const Dashboard = require('../controllers/grn/dashboard');  // metrics, list
const Recv      = require('../controllers/grn/receiving');  // list/getOne/update/block/unblock/markDamaged/moveToInventory/createFromGrn

/* ===== Dashboard / Worklist ===== */
router.get('/dashboard/metrics', Dashboard.metrics);
router.get('/dashboard/list',    Dashboard.list);
router.get('/metrics/received',  Dashboard.metricsReceived);
router.get('/series/received',   Dashboard.seriesReceived);

/* ===== Export ===== */
router.get('/export/:id', Header.exportOne);

/* ===== Receiving (quarantine stock) ===== */
router.get('/receiving',                  Recv.list);                // browse quarantine
router.get('/receiving/:id',              Recv.getOne);
router.put('/receiving/:id',              Recv.update);              // edit area/rack/pos/status/notes
router.post('/:id/receiving/create-from-grn', Recv.createFromGrn);  // idempotent build from GRN

router.post('/receiving/:id/block',        Recv.block);
router.post('/receiving/:id/unblock',      Recv.unblock);
router.post('/receiving/:id/mark-damaged', Recv.markDamaged);
router.post('/receiving/:id/move',         Recv.moveToInventory);

/* ===== GRN Header ===== */

router.post('/start',        Header.start);        // Start GRN (status → In-Progress)
router.get('/receiving-points', (_req,res)=>res.json({ data: [] }));



router.get('/:id',           Header.getOne);       // Header + lines + summary
router.put('/:id/header',    Header.updateHeader); // Edit header (A/B/C/F boxes)
router.post('/:id/attach',   Header.attach);       // Add/remove attachment keys
router.post('/:id/finalize', Header.finalize);     // Finalize → create stock_in_receiving
router.post('/:id/cancel',   Header.cancel);       // Cancel if no receiving stock

/* ===== GRN Lines (Box D) ===== */
router.get('/:id/lines',              Lines.listForGrn);
router.post('/:id/lines',             Lines.addLine);
router.put('/:id/lines/:lineId',      Lines.updateLine);
router.delete('/:id/lines/:lineId',   Lines.removeLine);

// routes/grn_routes.js
router.post('/receiving-points', async (req, res) => {
  // TODO: validate + save to ReceivingPoint table
  const { kind, name } = req.body || {};
  if (!name) return res.status(400).json({ message: 'name required' });
  res.json({ ok: true, data: { id: Date.now(), kind, name } });
});

module.exports = router;

/* Mount:
   const grnRoutes = require('./routes/grn_routes');
   app.use('/api/grn', grnRoutes);

Permissions:
  grn.view   → GETs (/dashboard/*, /:id, /:id/lines, /receiving*)
  grn.create → POST /start, POST /:id/lines
  grn.edit   → PUT /:id/header, PUT /:id/lines/:lineId, PUT /receiving/:id,
               POST /:id/attach, /:id/finalize, /:id/cancel,
               POST /receiving/:id/(block|unblock|mark-damaged|move),
               POST /:id/receiving/create-from-grn
  grn.export → GET /export/:id
*/