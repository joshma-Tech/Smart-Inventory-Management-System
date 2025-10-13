import express from 'express';
import axios from 'axios';
import { verifyToken as authenticate } from '../middleware/auth.js';
import checkPermission from '../middleware/checkpermission.js';

const router = express.Router();

// Inside Docker: service DNS + port
const BASE = process.env.SETTINGS_URL || 'http://settings-backend:3221';
// Settings backend mounts as: app.use('/settings/company', companyRoutes)
const BASE_PATH = '/settings/companies';

// Reusable axios client
const client = axios.create({ baseURL: BASE, timeout: 10000 });

// Forward JWT to backend
const fwd = (req) => ({
  headers: {
    Authorization: req.token ? `Bearer ${req.token}` : (req.headers.authorization || ''),
  },
});

/** ---------- HEALTH ---------- **/
router.get('/company/ping', async (_req, res) => {
  try {
    const r = await client.get(`${BASE_PATH}/ping`);
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
  }
});

/** ---------- COMPANY CRUD ---------- **/

// CREATE
router.post(
  '/company/create',
  authenticate,
  checkPermission('settings.company.create'),
  async (req, res) => {
    try {
      const r = await client.post(`${BASE_PATH}/`, req.body, fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

// LIST (supports query params)
router.get(
  '/company/list',
  authenticate,
  checkPermission('settings.company.list'),
  async (req, res) => {
    try {
      const r = await client.get(`${BASE_PATH}/`, { ...fwd(req), params: req.query });
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

// VIEW ONE
router.get(
  '/company/view/:id',
  authenticate,
  checkPermission('settings.company.view'),
  async (req, res) => {
    try {
      const r = await client.get(`${BASE_PATH}/${req.params.id}`, fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

// UPDATE
router.put(
  '/company/update/:id',
  authenticate,
  checkPermission('settings.company.update'),
  async (req, res) => {
    try {
      const r = await client.put(`${BASE_PATH}/${req.params.id}`, req.body, fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

// DELETE
router.delete(
  '/company/delete/:id',
  authenticate,
  checkPermission('settings.company.delete'),
  async (req, res) => {
    try {
      const r = await client.delete(`${BASE_PATH}/${req.params.id}`, fwd(req));
      res.status(r.status).json(r.data);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

// EXPORT CSV
router.get(
  '/company/export',
  authenticate,
  checkPermission('settings.company.export'),
  async (req, res) => {
    try {
      const r = await client.get(`${BASE_PATH}/export`, { ...fwd(req), params: req.query, responseType: 'stream' });
      res.set(r.headers);
      r.data.pipe(res);
    } catch (e) {
      res.status(e.response?.status || 500).json(e.response?.data || { error: e.message });
    }
  }
);

export default router;