const router = require('express').Router({ mergeParams: true });
const C = require('../controllers/purchase.controller');

router.post('/',       C.assignQc);
router.put('/:qcId',   C.updateQc);
router.delete('/:qcId', C.deleteQc);

module.exports = router;