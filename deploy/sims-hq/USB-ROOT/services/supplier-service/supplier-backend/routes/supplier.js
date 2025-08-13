const router = require('express').Router();
const { body } = require('express-validator');
const validate = require('../utils/validate');
const ctrl = require('../controllers/supplierController');

router.post('/',
  [ body('company_name').isString().isLength({min:2}),
    body('email').isEmail(),
    body('status').optional().isIn(['active','inactive','pending']) ],
  validate,
  ctrl.create
);

router.put('/:id',
  [ body('email').optional().isEmail(),
    body('status').optional().isIn(['active','inactive','pending']) ],
  validate,
  ctrl.update
);

module.exports = router;