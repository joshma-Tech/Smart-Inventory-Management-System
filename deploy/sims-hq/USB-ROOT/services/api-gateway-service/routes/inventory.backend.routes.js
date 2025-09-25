// services/api-gateway-service/routes/inventory.backend.routes.js
import express from 'express';
import axios from 'axios';
import { verifyToken as authenticate } from '../middleware/auth.js';
import checkPermission from '../middleware/checkpermission.js';

const router = express.Router();

const BASE =
  process.env.INVENTORY_SERVICE_URL ||
  process.env.INVENTORY_URL ||
  'http://inventory-backend:3340';

const client = axios.create({ baseURL: BASE, timeout: 10000 });

const fwd = (req) => ({
  headers: {
    Authorization:
      req.headers?.authorization ||
      (req.token ? `Bearer ${req.token}` : undefined),
  },
});

const handle = async (res, fn) => {
  try {
    const r = await fn();
    res.status(r.status).json(r.data);
  } catch (e) {
    res
      .status(e.response?.status || 500)
      .json(e.response?.data || { error: e.message });
  }
};

/* ---- health ---- */
router.get('/ping', async (_req, res) => {
  await handle(res, () => client.get('/health'));
});

/* ================= LOCATIONS (mounted under /inventory) ================= */
/* READ */
router.get(
  '/location',
  authenticate,
  checkPermission('inventory.locations.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/inventory/location', { ...fwd(req), params: req.query })
    );
  }
);

router.get(
  '/location/tree',
  authenticate,
  checkPermission('inventory.locations.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/inventory/location/tree', { ...fwd(req), params: req.query })
    );
  }
);

router.get(
  '/location/breadcrumbs/:id',
  authenticate,
  checkPermission('inventory.locations.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get(`/inventory/location/breadcrumbs/${req.params.id}`, fwd(req))
    );
  }
);

router.get(
  '/location/check/code/:full_code',
  authenticate,
  checkPermission('inventory.locations.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get(`/inventory/location/check/code/${encodeURIComponent(req.params.full_code)}`, fwd(req))
    );
  }
);

router.get(
  '/location/:id',
  authenticate,
  checkPermission('inventory.locations.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get(`/inventory/location/${req.params.id}`, fwd(req))
    );
  }
);

/* WRITE */
router.post(
  '/location',
  authenticate,
  checkPermission('inventory.locations.create'),
  async (req, res) => {
    await handle(res, () =>
      client.post('/inventory/location', req.body, fwd(req))
    );
  }
);

router.put(
  '/location/:id',
  authenticate,
  checkPermission('inventory.locations.edit'),
  async (req, res) => {
    await handle(res, () =>
      client.put(`/inventory/location/${req.params.id}`, req.body, fwd(req))
    );
  }
);

router.delete(
  '/location/:id',
  authenticate,
  checkPermission('inventory.locations.delete'),
  async (req, res) => {
    await handle(res, () =>
      client.delete(`/inventory/location/${req.params.id}`, fwd(req))
    );
  }
);

router.post(
  '/location/:id/restore',
  authenticate,
  checkPermission('inventory.locations.edit'),
  async (req, res) => {
    await handle(res, () =>
      client.post(`/inventory/location/${req.params.id}/restore`, req.body, fwd(req))
    );
  }
);

export default router;