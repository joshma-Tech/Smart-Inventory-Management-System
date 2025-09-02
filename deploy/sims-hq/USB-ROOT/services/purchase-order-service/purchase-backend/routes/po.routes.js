const router = require('express').Router();
const C = require('../controllers/purchase.controller');

router.get('/', C.listPOs);
router.post('/', C.createPO);
router.get('/:id', C.getPO);
router.put('/:id', C.updatePO);
router.delete('/:id', C.deletePO);

router.post('/:id/confirm', C.confirmPO);
router.post('/:id/cancel',  C.cancelPO);

module.exports = router;