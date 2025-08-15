
import express from 'express';
import axios from 'axios';
import { verifyToken as authenticate } from '../middleware/auth.js';
const router = express.Router();
// Docker DNS name from env, fallback to service name + port
const BASE = 'http://global-backend:33031';
const client = axios.create({ baseURL: BASE, timeout: 8000 });
const fwd = (req) => ({ headers: { Authorization: req.token ? `Bearer ${req.token}` : '' } });
// ---- HEALTH ----
router.get('/health', async (req, res) => {
  try {
    const r = await client.get('/health');
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
  }
});
// ---- MENU ----
router.get('/menu', authenticate, async (req, res) => {
  try {
    const r = await client.get('/menu', fwd(req));
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
  }
});
// ---- REGISTRY ----
router.get('/registry', authenticate, async (req, res) => {
  try {
    const r = await client.get('/registry', fwd(req));
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
  }
});
router.put('/registry', authenticate, async (req, res) => {
  try {
    const r = await client.put('/registry', req.body, fwd(req));
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
  }
});
// ---- SETTINGS ----
router.get('/settings', authenticate, async (req, res) => {
  try {
    const r = await client.get('/settings', fwd(req));
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
  }
});
router.patch('/settings', authenticate, async (req, res) => {
  try {
    const r = await client.patch('/settings', req.body, fwd(req));
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
  }
});
export default router;









