const express = require('express');
const {
  createSupplier,
  listSuppliers,
  getSupplierById,
  updateSupplier,
  deleteSupplier,
  countSuppliers,  
} = require('../controllers/supplier.controllers');

const router = express.Router();

router.get('/ping', (req, res) => res.json({ ok: true })); // optional ping
router.post('/', createSupplier);
router.get('/', listSuppliers);
router.get('/count', countSuppliers);  // ⬅️ add this
router.get('/:id', getSupplierById);
router.put('/:id', updateSupplier);
router.delete('/:id', deleteSupplier);


module.exports = router;