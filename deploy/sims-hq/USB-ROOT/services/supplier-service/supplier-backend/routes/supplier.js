// routes/supplier.js
const router = require('express').Router();
const { body } = require('express-validator');
const validate = require('../utils/validate');
const ctrl = require('../controllers/supplierController');

// List with paging/search
router.get('/', ctrl.list);

// Get one
router.get('/:id', ctrl.getOne);

// Create with validation
router.post(
  '/',
  [
    body('company_name').isString().isLength({ min: 2 }),
    body('email').isEmail(),
    body('status').optional().isIn(['active', 'inactive', 'pending']),
  ],
  validate,
  ctrl.create
);

// Update with validation
router.put(
  '/:id',
  [
    body('email').optional().isEmail(),
    body('status').optional().isIn(['active', 'inactive', 'pending']),
  ],
  validate,
  ctrl.update
);

// Delete (JSON response)
router.delete('/:id', ctrl.remove);

module.exports = router;