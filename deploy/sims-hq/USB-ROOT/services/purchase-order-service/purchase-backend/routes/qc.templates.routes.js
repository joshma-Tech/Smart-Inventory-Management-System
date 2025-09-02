// routes/qc.templates.routes.js
const router = require('express').Router();
const QC = require('../controllers/qc.controller');

router.get('/templates',                 QC.listTemplates);
router.post('/templates',                QC.createTemplate);
router.get('/templates/:id',             QC.getTemplate);
router.put('/templates/:id',             QC.updateTemplate);
router.delete('/templates/:id',          QC.deleteTemplate);

router.post('/templates/:id/items',           QC.addTemplateItem);
router.put('/templates/:id/items/:itemId',    QC.updateTemplateItem);
router.delete('/templates/:id/items/:itemId', QC.deleteTemplateItem);

module.exports = router;