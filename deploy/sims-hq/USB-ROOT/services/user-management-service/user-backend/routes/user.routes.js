const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const auth = require('../middleware/auth');

// 👇 add this line at the top (no auth) just for testing
router.get('/ping', (req, res) => res.json({ ok: true, where: '/api/user/ping (router)' }));

// User routes
router.post('/create', auth, userController.createUser);
router.get('/list', auth, userController.getAllUsers);
router.put('/update/:id', auth, userController.updateUser);
router.delete('/delete/:id', auth, userController.deleteUser);

module.exports = router;