// services/product-service/routes/hsn.routes.js
const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const H = require('../controllers/hsn');

// ping
router.get('/hsn-gst/ping', (req, res) => res.json({ ok: true, where: '/hsn-gst' }));

// list + get one
router.get('/hsn-gst', auth, H.list);              // optional filters via query params
router.get('/hsn-gst/:hsn', auth, H.getByHsn);     // :hsn is the 6-digit code

// create / update / delete
router.post('/hsn-gst', auth, H.create);           // { hsn_code, gst_rate, description }
router.put('/hsn-gst/:hsn', auth, H.update);       // updates by hsn_code
router.delete('/hsn-gst/:hsn', auth, H.remove);    // deletes by hsn_code

module.exports = router;