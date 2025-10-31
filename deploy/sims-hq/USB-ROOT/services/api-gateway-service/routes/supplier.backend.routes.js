// services/api-gateway-service/routes/supplier.backend.routes.js
import express from 'express';
import axios from 'axios';
import { verifyToken as authenticate } from '../middleware/auth.js';
import checkPermission from '../middleware/checkpermission.js';

const router = express.Router();

// Inside Docker: service DNS + port
const BASE = process.env.SUPPLIER_URL || 'http://supplier-backend:3220';

// Reusable axios client
const client = axios.create({ baseURL: BASE, timeout: 10000 });

// Forward thapp.use('/login', authRoutes);e JWT to the backend (prefer the token decoded by auth middleware)
const fwd = (req) => ({
  headers: {
    Authorization: req.token ? `Bearer ${req.token}` : (req.headers.authorization || ''),
  },
});

/** ---------- HEALTH ---------- **/
router.get('/ping', async (_req, res) => {
  try {
    const r = await client.get('/health');
    res.status(r.status).json(r.data);
  } catch (e) {
    res
      .status(e.response?.status || 500)
      .json(e.response?.data || { error: e.message });
  }
});

/** ---------- SUPPLIER CRUD ---------- **/
// CREATE
router.post(
  '/create',
  authenticate,
  checkPermission('supplier.create'),
  async (req, res) => {
    try {
      const r = await client.post('/suppliers', req.body, fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res
        .status(e.response?.status || 500)
        .json(e.response?.data || { error: e.message });
    }
  }
);

// LIST (supports ?page=&limit=&q=&status=)
router.get(
  '/list',
  authenticate,
  checkPermission('supplier.list'),
  async (req, res) => {
    try {
      const r = await client.get('/suppliers', { ...fwd(req), params: req.query });
      res.status(r.status).json(r.data);
    } catch (e) {
      res
        .status(e.response?.status || 500)
        .json(e.response?.data || { error: e.message });
    }
  }
);

// VIEW ONE
router.get(
  '/view/:id',
  authenticate,
  checkPermission('supplier.view'),
  async (req, res) => {
    try {
      const r = await client.get(`/suppliers/${req.params.id}`, fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res
        .status(e.response?.status || 500)
        .json(e.response?.data || { error: e.message });
    }
  }
);

// UPDATE
router.put(
  '/update/:id',
  authenticate,
  checkPermission('supplier.update'),
  async (req, res) => {
    try {
      const r = await client.put(`/suppliers/${req.params.id}`, req.body, fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res
        .status(e.response?.status || 500)
        .json(e.response?.data || { error: e.message });
    }
  }
);

// DELETE
router.delete(
  '/delete/:id',
  authenticate,
  checkPermission('supplier.delete'),
  async (req, res) => {
    try {
      const r = await client.delete(`/suppliers/${req.params.id}`, fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res
        .status(e.response?.status || 500)
        .json(e.response?.data || { error: e.message });
    }
  }
);



// COUNT (total suppliers)
router.get(
  '/count',
  authenticate,
  checkPermission('supplier.list'),   // same permission as list
  async (req, res) => {
    try {
      const r = await client.get('/suppliers/count', { ...fwd(req), params: req.query });
      res.status(r.status).json(r.data);
    } catch (e) {
      res
        .status(e.response?.status || 500)
        .json(e.response?.data || { error: e.message });
    }
  }
);
export default router;