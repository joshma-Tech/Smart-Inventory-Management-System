import { Router } from 'express';
import { readSettings, writeSettings } from '../controllers/settings.controller.js';

const router = Router();
router.get('/settings', readSettings);
router.patch('/settings', writeSettings);
export default router;