const router = require('express').Router({ mergeParams: true });
const C = require('../controllers/purchase.controller');

router.post('/',            C.addCharge);
router.put('/:chargeId',    C.updateCharge);
router.delete('/:chargeId', C.deleteCharge);

module.exports = router;