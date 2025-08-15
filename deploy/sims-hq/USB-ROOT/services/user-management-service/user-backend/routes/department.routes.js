const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const dept = require('../controllers/department.controller');

router.get('/list',    auth, dept.getAllDepartments);
router.post('/create', auth, dept.createDepartment);

module.exports = router;