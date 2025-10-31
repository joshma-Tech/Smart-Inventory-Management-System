import express from 'express';
import axios from 'axios';
import { verifyToken as authenticate } from '../middleware/auth.js';
import checkPermission from '../middleware/checkpermission.js';

const router = express.Router();

// Internal DNS/port of sales backend
const BASE =
  process.env.SALES_SERVICE_URL ||
  process.env.SALES_URL ||
  'http://sales-backend:3223';

// Reusable axios client
const client = axios.create({ baseURL: BASE, timeout: 10000 });

// Forward Authorization header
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

/* ---------------- Sales Bills (Header) ---------------- */
// LIST
router.get(
  '/sales-bills',
  authenticate,
  checkPermission('sales_bills.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/sales', { ...fwd(req), params: req.query })
    );
  }
);

// CREATE
router.post(
  '/sales-bills',
  authenticate,
  checkPermission('sales_bills.create'),
  async (req, res) => {
    await handle(res, () => client.post('/sales', req.body, fwd(req)));
  }
);

// GET ONE
router.get(
  '/sales-bills/:id',
  authenticate,
  checkPermission('sales_bills.view'),
  async (req, res) => {
    await handle(res, () => client.get(`/sales/${req.params.id}`, fwd(req)));
  }
);

// UPDATE
router.put(
  '/sales-bills/:id',
  authenticate,
  checkPermission('sales_bills.edit'),
  async (req, res) => {
    await handle(res, () => client.put(`/sales/${req.params.id}`, req.body, fwd(req)));
  }
);

// DELETE
router.delete(
  '/sales-bills/:id',
  authenticate,
  checkPermission('sales_bills.delete'),
  async (req, res) => {
    await handle(res, () => client.delete(`/sales/${req.params.id}`, fwd(req)));
  }
);

/* ---------------- Status / Actions ---------------- */
router.post(
  '/sales-bills/:id/recompute',
  authenticate,
  checkPermission('sales_bills.edit'),
  async (req, res) => {
    await handle(res, () => client.post(`/sales/${req.params.id}/recompute`, req.body, fwd(req)));
  }
);

router.get(
  '/sales-bills/:id/tax-breakup',
  authenticate,
  checkPermission('sales_bills.view'),
  async (req, res) => {
    await handle(res, () => client.get(`/sales/${req.params.id}/tax-breakup`, fwd(req)));
  }
);

/* ---------------- Lines ---------------- */
router.post(
  '/sales-bills/:id/lines',
  authenticate,
  checkPermission('sales_bills.create'),
  async (req, res) => {
    await handle(res, () => client.post(`/sales/${req.params.id}/lines`, req.body, fwd(req)));
  }
);

router.put(
  '/sales-bills/:id/lines/:lineId',
  authenticate,
  checkPermission('sales_bills.edit'),
  async (req, res) => {
    await handle(res, () =>
      client.put(`/sales/${req.params.id}/lines/${req.params.lineId}`, req.body, fwd(req))
    );
  }
);

router.delete(
  '/sales-bills/:id/lines/:lineId',
  authenticate,
  checkPermission('sales_bills.delete'),
  async (req, res) => {
    await handle(res, () =>
      client.delete(`/sales/${req.params.id}/lines/${req.params.lineId}`, fwd(req))
    );
  }
);

/* ---------------- Charges ---------------- */
router.post(
  '/sales-bills/:id/charges',
  authenticate,
  checkPermission('sales_bills.create'),
  async (req, res) => {
    await handle(res, () => client.post(`/sales/${req.params.id}/charges`, req.body, fwd(req)));
  }
);

router.put(
  '/sales-bills/:id/charges/:chargeId',
  authenticate,
  checkPermission('sales_bills.edit'),
  async (req, res) => {
    await handle(res, () =>
      client.put(`/sales/${req.params.id}/charges/${req.params.chargeId}`, req.body, fwd(req))
    );
  }
);

router.delete(
  '/sales-bills/:id/charges/:chargeId',
  authenticate,
  checkPermission('sales_bills.delete'),
  async (req, res) => {
    await handle(res, () =>
      client.delete(`/sales/${req.params.id}/charges/${req.params.chargeId}`, fwd(req))
    );
  }
);

/* ---------------- Receipts (payments) ---------------- */
router.post(
  '/sales-bills/:id/receipts',
  authenticate,
  checkPermission('sales_bills.edit'),
  async (req, res) => {
    await handle(res, () => client.post(`/sales/${req.params.id}/receipts`, req.body, fwd(req)));
  }
);

router.delete(
  '/sales-bills/:id/receipts/:rid',
  authenticate,
  checkPermission('sales_bills.delete'),
  async (req, res) => {
    await handle(res, () => client.delete(`/sales/${req.params.id}/receipts/${req.params.rid}`, fwd(req)));
  }
);

/* ---------------- Exports ---------------- */
router.get(
  '/sales-bills/export',
  authenticate,
  checkPermission('sales_bills.export'),
  async (req, res) => {
    await handle(res, () => client.get('/sales/export', { ...fwd(req), params: req.query }));
  }
);

router.get(
  '/sales-bills/:id/export',
  authenticate,
  checkPermission('sales_bills.export'),
  async (req, res) => {
    await handle(res, () => client.get(`/sales/${req.params.id}/export`, fwd(req)));
  }
);

/* ---------------- Child lists (Lines / Charges / Receipts) ---------------- */
router.get(
  '/sales-bills/:id/lines',
  authenticate,
  checkPermission('sales_bills.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get(`/sales/${req.params.id}/lines`, { ...fwd(req), params: req.query })
    );
  }
);

router.get(
  '/sales-bills/:id/charges',
  authenticate,
  checkPermission('sales_bills.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get(`/sales/${req.params.id}/charges`, { ...fwd(req), params: req.query })
    );
  }
);

router.get(
  '/sales-bills/:id/receipts',
  authenticate,
  checkPermission('sales_bills.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get(`/sales/${req.params.id}/receipts`, { ...fwd(req), params: req.query })
    );
  }
);

router.get(
  '/sales-bills/:id',
  authenticate,
  checkPermission('sales_bills.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get(`/sales/${req.params.id}`, { ...fwd(req), params: req.query })
    );
  }
);
// METRICS: paid totals (all-time / today / month)
router.get(
  '/sales-bills/metrics/paid',
  authenticate,
  checkPermission('sales_bills.view'),
  async (req, res) => {
    await handle(res, () =>
      // backend route lives under /sales in this service
      client.get('/sales/metrics/paid', { ...fwd(req), params: req.query })
    );
  }
);

// METRICS: paid series (today by hour, month by day)
router.get(
  '/sales-bills/metrics/paid-series',
  authenticate,
  checkPermission('sales_bills.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/sales/metrics/paid-series', { ...fwd(req), params: req.query })
    );
  }
);





export default router;