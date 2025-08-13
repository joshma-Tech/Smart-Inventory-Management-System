import express from 'express';
import { login, logout } from '../services/auth.service.js';

const router = express.Router();

router.post('/', login);
router.post('/logout', logout);

export default router; // ✅ Only once