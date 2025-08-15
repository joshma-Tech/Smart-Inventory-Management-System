// services/api-gateway-service/routes/user.backend.routes.js
import express from 'express';
import axios from 'axios';
import { verifyToken as authenticate } from '../middleware/auth.js';
import checkPermission from '../middleware/checkpermission.js';

const router = express.Router();

// Internal Docker DNS name + port
const BASE = process.env.USER_MGMT_URL || 'http://user-management-service:3200';

// Reusable axios client
const client = axios.create({ baseURL: BASE, timeout: 8000 });

// Forward Authorization header if present
const fwd = (req) => ({
  headers: { Authorization: req.token ? `Bearer ${req.token}` : '' }
});

// ------- USER -------
router.get('/user/ping', async (req, res) => {
  try {
    const r = await client.get('/api/user/ping', fwd(req));
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
  }
});

router.post(
  '/user/create',
  authenticate,
  checkPermission('user.create'),
  async (req, res) => {
    try {
      const r = await client.post('/api/user/create', req.body, fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

router.get(
  '/user/list',
  authenticate,
  checkPermission('user.list'),
  async (req, res) => {
    try {
      const r = await client.get('/api/user/list', fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

router.put(
  '/user/update/:id',
  authenticate,
  checkPermission('user.edit'),           // ← was user.update
  async (req, res) => {
    try {
      const r = await client.put(`/api/user/update/${req.params.id}`, req.body, fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

router.delete(
  '/user/delete/:id',
  authenticate,
  checkPermission('user.delete'),
  async (req, res) => {
    try {
      const r = await client.delete(`/api/user/delete/${req.params.id}`, fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

// ------- DESIGNATION -------
router.post(
  '/designation/create',
  authenticate,
  checkPermission('designation.create'),
  async (req, res) => {
    try {
      const r = await client.post('/api/designation/create', req.body, fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

router.get(
  '/designation/list',
  authenticate,
  checkPermission('designation.list'),
  async (req, res) => {
    try {
      const r = await client.get('/api/designation/list', fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

router.put(
  '/designation/update/:id',
  authenticate,
  checkPermission('designation.edit'),    // ← was designation.update
  async (req, res) => {
    try {
      const r = await client.put(`/api/designation/update/${req.params.id}`, req.body, fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

router.put(
  '/designation/disable/:id',
  authenticate,
  checkPermission('designation.disable'),
  async (req, res) => {
    try {
      const r = await client.put(`/api/designation/disable/${req.params.id}`, req.body, fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

// ------- PERMISSION -------
router.get(
  '/permission/all',
  authenticate,
  checkPermission('permission.view_all'),
  async (req, res) => {
    try {
      const r = await client.get('/api/permission/all', fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

router.post(
  '/permission/assign',
  authenticate,
  checkPermission('permission.assign'),
  async (req, res) => {
    try {
      const r = await client.post('/api/permission/assign', req.body, fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

router.get(
  '/permission/designation/:id',
  authenticate,
  checkPermission('permission.designation.view'), // ← was permission.designation_view
  async (req, res) => {
    try {
      const r = await client.get(`/api/permission/designation/${req.params.id}`, fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

// ------- DEPARTMENT -------
router.get(
  '/department/list',
  authenticate,
  checkPermission('department.list'),
  async (req, res) => {
    try {
      const r = await client.get('/api/department/list', fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

router.post(
  '/department/create',
  authenticate,
  checkPermission('department.create'),
  async (req, res) => {
    try {
      const r = await client.post('/api/department/create', req.body, fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

export default router;