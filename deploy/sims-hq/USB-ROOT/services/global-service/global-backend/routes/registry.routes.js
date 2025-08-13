import { Router } from 'express';
import { fetchRegistry } from '../controllers/registry.controller.js';

const router = Router();
router.get('/registry', fetchRegistry);
export default router;