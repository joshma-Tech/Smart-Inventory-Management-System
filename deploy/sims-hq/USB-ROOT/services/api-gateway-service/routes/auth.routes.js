import express from 'express';
import { login } from '../services/auth.service.js';

const router = express.Router();

router.post('/', login);

export default router; // ✅ Only once