const router = require('express').Router({ mergeParams: true });
const C = require('../controllers/purchase.controller');

router.post('/',        C.addLine);
router.put('/:lineId',  C.updateLine);
router.delete('/:lineId', C.deleteLine);

module.exports = router;