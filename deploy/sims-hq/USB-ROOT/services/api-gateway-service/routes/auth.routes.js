import express from 'express';
import { login, logout } from '../services/auth.service.js';

const router = express.Router();

router.post('/', login);     // ✅ /api/login
router.post('/logout', logout);   // ✅ /api/logout

export default router; // ✅ Only once