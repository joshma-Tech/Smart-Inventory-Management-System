const express = require('express');
const {
  createSupplier,
  listSuppliers,
  getSupplierById,
  updateSupplier,
  deleteSupplier
} = require('../controllers/supplier.controllers');

const router = express.Router();

router.get('/ping', (req, res) => res.json({ ok: true })); // optional ping
router.post('/', createSupplier);
router.get('/', listSuppliers);
router.get('/:id', getSupplierById);
router.put('/:id', updateSupplier);
router.delete('/:id', deleteSupplier);

module.exports = router;