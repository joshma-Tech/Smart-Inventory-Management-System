// services/product-service/routes/colors.routes.js
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const C = require('../controllers/colors');

router.get('/colors', auth, C.list);
router.post('/colors', auth, C.create);
router.put('/colors/:id', auth, C.update);
router.delete('/colors/:id', auth, C.remove);

module.exports = router;