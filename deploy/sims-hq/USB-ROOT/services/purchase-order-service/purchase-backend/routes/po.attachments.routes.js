const router = require('express').Router({ mergeParams: true });
const C = require('../controllers/purchase.controller');

router.post('/',        C.addAttachment);
router.delete('/:attId', C.deleteAttachment);

module.exports = router;