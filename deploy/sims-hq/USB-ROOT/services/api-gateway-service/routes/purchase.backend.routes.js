// services/api-gateway-service/routes/purchase.backend.routes.js
import express from 'express';
import axios from 'axios';
import { verifyToken as authenticate } from '../middleware/auth.js';
import checkPermission from '../middleware/checkpermission.js';

const router = express.Router();

// Internal DNS/port of purchase backend
const BASE =
  process.env.PURCHASE_SERVICE_URL ||
  process.env.PURCHASE_URL ||
  'http://purchase-backend:3330';

// Reusable axios client
const client = axios.create({ baseURL: BASE, timeout: 10000 });

// Forward the incoming Authorization header (or req.token if your auth sets one)
const fwd = (req) => ({
  headers: {
    Authorization:
      req.headers?.authorization ||
      (req.token ? `Bearer ${req.token}` : undefined),
  },
});

// Standard proxy wrapper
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

/* ---------------- Health ---------------- */
router.get('/ping', async (_req, res) => {
  await handle(res, () => client.get('/health'));
});

/* ---------------- Purchase Orders (Header) ---------------- */
// LIST
router.get(
  '/purchase-orders',
  authenticate,
  checkPermission('purchase_orders.view'),
  async (req, res) => {
    await handle(res, () => client.get('/purchase', { ...fwd(req), params: req.query }));
  }
);

// CREATE
router.post(
  '/purchase-orders',
  authenticate,
  checkPermission('purchase_orders.create'),
  async (req, res) => {
    await handle(res, () => client.post('/purchase', req.body, fwd(req)));
  }
);

// GET ONE
router.get(
  '/purchase-orders/:id',
  authenticate,
  checkPermission('purchase_orders.view'),
  async (req, res) => {
    await handle(res, () => client.get(`/purchase/${req.params.id}`, fwd(req)));
  }
);

// UPDATE HEADER
router.put(
  '/purchase-orders/:id',
  authenticate,
  checkPermission('purchase_orders.edit'),
  async (req, res) => {
    await handle(res, () => client.put(`/purchase/${req.params.id}`, req.body, fwd(req)));
  }
);

// DELETE HEADER
router.delete(
  '/purchase-orders/:id',
  authenticate,
  checkPermission('purchase_orders.delete'),
  async (req, res) => {
    await handle(res, () => client.delete(`/purchase/${req.params.id}`, fwd(req)));
  }
);

/* ---------------- Status / Actions ---------------- */
router.post(
  '/purchase-orders/:id/confirm',
  authenticate,
  checkPermission('purchase_orders.edit'),
  async (req, res) => {
    await handle(res, () => client.post(`/purchase/${req.params.id}/confirm`, req.body, fwd(req)));
  }
);

router.post(
  '/purchase-orders/:id/cancel',
  authenticate,
  checkPermission('purchase_orders.edit'),
  async (req, res) => {
    await handle(res, () => client.post(`/purchase/${req.params.id}/cancel`, req.body, fwd(req)));
  }
);

router.post(
  '/purchase-orders/:id/recompute',
  authenticate,
  checkPermission('purchase_orders.edit'),
  async (req, res) => {
    await handle(res, () => client.post(`/purchase/${req.params.id}/recompute`, req.body, fwd(req)));
  }
);

/* ---------------- Lines ---------------- */
router.post(
  '/purchase-orders/:id/lines',
  authenticate,
  checkPermission('purchase_orders.create'),
  async (req, res) => {
    await handle(res, () => client.post(`/purchase/${req.params.id}/lines`, req.body, fwd(req)));
  }
);

router.put(
  '/purchase-orders/:id/lines/:lineId',
  authenticate,
  checkPermission('purchase_orders.edit'),
  async (req, res) => {
    await handle(res, () => client.put(
      `/purchase/${req.params.id}/lines/${req.params.lineId}`,
      req.body,
      fwd(req)
    ));
  }
);

router.delete(
  '/purchase-orders/:id/lines/:lineId',
  authenticate,
  checkPermission('purchase_orders.delete'),
  async (req, res) => {
    await handle(res, () => client.delete(
      `/purchase/${req.params.id}/lines/${req.params.lineId}`,
      fwd(req)
    ));
  }
);

/* ---------------- Charges ---------------- */
router.post(
  '/purchase-orders/:id/charges',
  authenticate,
  checkPermission('purchase_orders.create'),
  async (req, res) => {
    await handle(res, () => client.post(`/purchase/${req.params.id}/charges`, req.body, fwd(req)));
  }
);

router.put(
  '/purchase-orders/:id/charges/:chargeId',
  authenticate,
  checkPermission('purchase_orders.edit'),
  async (req, res) => {
    await handle(res, () => client.put(
      `/purchase/${req.params.id}/charges/${req.params.chargeId}`,
      req.body,
      fwd(req)
    ));
  }
);

router.delete(
  '/purchase-orders/:id/charges/:chargeId',
  authenticate,
  checkPermission('purchase_orders.delete'),
  async (req, res) => {
    await handle(res, () => client.delete(
      `/purchase/${req.params.id}/charges/${req.params.chargeId}`,
      fwd(req)
    ));
  }
);

/* ---------------- Attachments ---------------- */
router.post(
  '/purchase-orders/:id/attachments',
  authenticate,
  checkPermission('purchase_orders.create'),
  async (req, res) => {
    await handle(res, () => client.post(
      `/purchase/${req.params.id}/attachments`,
      req.body,
      fwd(req)
    ));
  }
);

router.put(
  '/purchase-orders/:id/attachments/:attId',
  authenticate,
  checkPermission('purchase_orders.edit'),
  async (req, res) => {
    await handle(res, () => client.put(
      `/purchase/${req.params.id}/attachments/${req.params.attId}`,
      req.body,
      fwd(req)
    ));
  }
);

router.delete(
  '/purchase-orders/:id/attachments/:attId',
  authenticate,
  checkPermission('purchase_orders.delete'),
  async (req, res) => {
    await handle(res, () => client.delete(
      `/purchase/${req.params.id}/attachments/${req.params.attId}`,
      fwd(req)
    ));
  }
);

/* ---------------- Exports & Tax breakup ---------------- */
router.get(
  '/purchase-orders/export',
  authenticate,
  checkPermission('purchase_orders.export'),
  async (req, res) => {
    await handle(res, () => client.get('/purchase/export', { ...fwd(req), params: req.query }));
  }
);

router.get(
  '/purchase-orders/:id/export',
  authenticate,
  checkPermission('purchase_orders.export'),
  async (req, res) => {
    await handle(res, () => client.get(`/purchase/${req.params.id}/export`, fwd(req)));
  }
);

router.get(
  '/purchase-orders/:id/tax-breakup',
  authenticate,
  checkPermission('purchase_orders.view'),
  async (req, res) => {
    await handle(res, () => client.get(`/purchase/${req.params.id}/tax-breakup`, fwd(req)));
  }
);

export default router;