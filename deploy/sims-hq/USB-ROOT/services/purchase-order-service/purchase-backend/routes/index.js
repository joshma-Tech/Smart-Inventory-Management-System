// routes/index.js
const router = require('express').Router();

router.use('/', require('./health.routes'));     // /purchase/ping, /purchase/qc/ping
router.use('/po', require('./po.routes'));       // header + status
router.use('/po', require('./po.lines.routes')); // /purchase/po/:id/lines
router.use('/po', require('./po.charges.routes'));
router.use('/po', require('./po.attachments.routes'));
router.use('/po', require('./po.qc.routes'));
router.use('/qc', require('./qc.templates.routes')); // /purchase/qc/templates...

module.exports = router;