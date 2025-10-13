const express = require('express');
const ctl = require('../controllers/company.controller');
const router = express.Router();

router.get('/ping', (_req, res) => res.json({ ok: true }));

// CRUD
router.post('/', ctl.create);
router.get('/', ctl.list);             // view all (with search/paging)
router.get('/export', ctl.exportCSV);  // export
router.get('/:id', ctl.getOne);        // view single
router.put('/:id', ctl.update);
router.delete('/:id', ctl.remove);

module.exports = router;