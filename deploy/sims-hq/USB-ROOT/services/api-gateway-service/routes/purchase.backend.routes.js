// services/api-gateway-service/routes/purchase.backend.routes.js
import express from 'express';
import axios from 'axios';
import { verifyToken as authenticate } from '../middleware/auth.js';
import checkPermission from '../middleware/checkpermission.js';

const router = express.Router();

// Internal Docker DNS name + port of purchase-backend
const BASE = process.env.PURCHASE_URL || 'http://purchase-backend:3330';

// Reusable axios client
const client = axios.create({
  baseURL: BASE,
  timeout: 8000,
});

// Forward Authorization header if present
const fwd = (req) => ({
  headers: { Authorization: req.token ? `Bearer ${req.token}` : '' }
});

// ---------- PING / SEED ----------
router.get('/purchase/ping', async (req, res) => {
  try {
    const r = await client.get('/purchase/', fwd(req)); // backend has GET /purchase/
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
  }
});

router.post('/purchase/mock/seed', async (req, res) => {
  try {
    const r = await client.post('/purchase/mock/seed', req.body, fwd(req));
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
  }
});

// ---------- ORDERS ----------
router.get('/purchase/orders', authenticate, checkPermission('purchase.list'), async (req, res) => {
  try {
    const r = await client.get('/purchase/orders', fwd(req));
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
  }
});

router.get('/purchase/orders/:id', authenticate, checkPermission('purchase.view'), async (req, res) => {
  try {
    const r = await client.get(`/purchase/orders/${req.params.id}`, fwd(req));
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
  }
});

router.post('/purchase/orders', authenticate, checkPermission('purchase.create'), async (req, res) => {
  try {
    const r = await client.post('/purchase/orders', req.body, fwd(req));
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
  }
});

router.put('/purchase/orders/:id', authenticate, checkPermission('purchase.update'), async (req, res) => {
  try {
    const r = await client.put(`/purchase/orders/${req.params.id}`, req.body, fwd(req));
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
  }
});

router.patch('/purchase/orders/:id', authenticate, checkPermission('purchase.update'), async (req, res) => {
  try {
    const r = await client.patch(`/purchase/orders/${req.params.id}`, req.body, fwd(req));
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
  }
});

router.delete('/purchase/orders/:id', authenticate, checkPermission('purchase.delete'), async (req, res) => {
  try {
    const r = await client.delete(`/purchase/orders/${req.params.id}`, fwd(req));
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
  }
});

export default router;
