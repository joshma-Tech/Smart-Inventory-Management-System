// routes/health.routes.js
const router = require('express').Router();

router.get('/ping', (_req, res) => res.json({ ok: true }));
router.get('/qc/ping', (_req, res) => res.json({ ok: true }));

module.exports = router;