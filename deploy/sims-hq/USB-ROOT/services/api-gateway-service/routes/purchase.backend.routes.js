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

// Forward Authorization header if present
const fwd = (req) => ({
  headers: { Authorization: req.token ? `Bearer ${req.token}` : undefined },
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
router.get('/ping', async (req, res) => {
  await handle(res, () => client.get('/purchase/ping', fwd(req)));
});

/* ---------------- PO header ---------------- */
router.get('/po', authenticate, checkPermission('po.view'), async (req, res) => {
  await handle(res, () =>
    client.get('/purchase/po', { ...fwd(req), params: req.query })
  );
});

router.post('/po', authenticate, checkPermission('po.create'), async (req, res) => {
  await handle(res, () => client.post('/purchase/po', req.body, fwd(req)));
});

router.get('/po/:id', authenticate, checkPermission('po.view'), async (req, res) => {
  await handle(res, () => client.get(`/purchase/po/${req.params.id}`, fwd(req)));
});

router.put('/po/:id', authenticate, checkPermission('po.update'), async (req, res) => {
  await handle(res, () =>
    client.put(`/purchase/po/${req.params.id}`, req.body, fwd(req))
  );
});

router.delete('/po/:id', authenticate, checkPermission('po.delete'), async (req, res) => {
  await handle(res, () => client.delete(`/purchase/po/${req.params.id}`, fwd(req)));
});

/* ---------------- Status ---------------- */
router.post(
  '/po/:id/confirm',
  authenticate,
  checkPermission('po.confirm'),
  async (req, res) => {
    await handle(res, () =>
      client.post(`/purchase/po/${req.params.id}/confirm`, req.body, fwd(req))
    );
  }
);

router.post(
  '/po/:id/cancel',
  authenticate,
  checkPermission('po.cancel'),
  async (req, res) => {
    await handle(res, () =>
      client.post(`/purchase/po/${req.params.id}/cancel`, req.body, fwd(req))
    );
  }
);

/* ---------------- Lines ---------------- */
router.post(
  '/po/:id/lines',
  authenticate,
  checkPermission('po.update'),
  async (req, res) => {
    await handle(res, () =>
      client.post(`/purchase/po/${req.params.id}/lines`, req.body, fwd(req))
    );
  }
);

router.put(
  '/po/:id/lines/:lineId',
  authenticate,
  checkPermission('po.update'),
  async (req, res) => {
    await handle(res, () =>
      client.put(
        `/purchase/po/${req.params.id}/lines/${req.params.lineId}`,
        req.body,
        fwd(req)
      )
    );
  }
);

router.delete(
  '/po/:id/lines/:lineId',
  authenticate,
  checkPermission('po.update'),
  async (req, res) => {
    await handle(res, () =>
      client.delete(
        `/purchase/po/${req.params.id}/lines/${req.params.lineId}`,
        fwd(req)
      )
    );
  }
);

/* ---------------- Charges ---------------- */
router.post(
  '/po/:id/charges',
  authenticate,
  checkPermission('po.update'),
  async (req, res) => {
    await handle(res, () =>
      client.post(`/purchase/po/${req.params.id}/charges`, req.body, fwd(req))
    );
  }
);

router.put(
  '/po/:id/charges/:chargeId',
  authenticate,
  checkPermission('po.update'),
  async (req, res) => {
    await handle(res, () =>
      client.put(
        `/purchase/po/${req.params.id}/charges/${req.params.chargeId}`,
        req.body,
        fwd(req)
      )
    );
  }
);

router.delete(
  '/po/:id/charges/:chargeId',
  authenticate,
  checkPermission('po.update'),
  async (req, res) => {
    await handle(res, () =>
      client.delete(
        `/purchase/po/${req.params.id}/charges/${req.params.chargeId}`,
        fwd(req)
      )
    );
  }
);

/* ---------------- Attachments ---------------- */
router.post(
  '/po/:id/attachments',
  authenticate,
  checkPermission('po.attach'),
  async (req, res) => {
    await handle(res, () =>
      client.post(
        `/purchase/po/${req.params.id}/attachments`,
        req.body,
        fwd(req)
      )
    );
  }
);

router.delete(
  '/po/:id/attachments/:attId',
  authenticate,
  checkPermission('po.attach'),
  async (req, res) => {
    await handle(res, () =>
      client.delete(
        `/purchase/po/${req.params.id}/attachments/${req.params.attId}`,
        fwd(req)
      )
    );
  }
);

/* ---------------- QC links on PO ---------------- */
router.post(
  '/po/:id/qc',
  authenticate,
  checkPermission('po.qc.manage'),
  async (req, res) => {
    await handle(res, () =>
      client.post(`/purchase/po/${req.params.id}/qc`, req.body, fwd(req))
    );
  }
);

router.put(
  '/po/:id/qc/:qcId',
  authenticate,
  checkPermission('po.qc.manage'),
  async (req, res) => {
    await handle(res, () =>
      client.put(
        `/purchase/po/${req.params.id}/qc/${req.params.qcId}`,
        req.body,
        fwd(req)
      )
    );
  }
);

router.delete(
  '/po/:id/qc/:qcId',
  authenticate,
  checkPermission('po.qc.manage'),
  async (req, res) => {
    await handle(res, () =>
      client.delete(
        `/purchase/po/${req.params.id}/qc/${req.params.qcId}`,
        fwd(req)
      )
    );
  }
);

/* ---------------- QC templates ---------------- */
router.get(
  '/qc/templates',
  authenticate,
  checkPermission('qc.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/purchase/qc/templates', { ...fwd(req), params: req.query })
    );
  }
);

router.post(
  '/qc/templates',
  authenticate,
  checkPermission('qc.manage'),
  async (req, res) => {
    await handle(res, () =>
      client.post('/purchase/qc/templates', req.body, fwd(req))
    );
  }
);

router.get(
  '/qc/templates/:id',
  authenticate,
  checkPermission('qc.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get(`/purchase/qc/templates/${req.params.id}`, fwd(req))
    );
  }
);

router.put(
  '/qc/templates/:id',
  authenticate,
  checkPermission('qc.manage'),
  async (req, res) => {
    await handle(res, () =>
      client.put(`/purchase/qc/templates/${req.params.id}`, req.body, fwd(req))
    );
  }
);

router.delete(
  '/qc/templates/:id',
  authenticate,
  checkPermission('qc.manage'),
  async (req, res) => {
    await handle(res, () =>
      client.delete(`/purchase/qc/templates/${req.params.id}`, fwd(req))
    );
  }
);

/* ---------------- QC template items ---------------- */
router.post(
  '/qc/templates/:id/items',
  authenticate,
  checkPermission('qc.manage'),
  async (req, res) => {
    await handle(res, () =>
      client.post(
        `/purchase/qc/templates/${req.params.id}/items`,
        req.body,
        fwd(req)
      )
    );
  }
);

router.put(
  '/qc/templates/:id/items/:itemId',
  authenticate,
  checkPermission('qc.manage'),
  async (req, res) => {
    await handle(res, () =>
      client.put(
        `/purchase/qc/templates/${req.params.id}/items/${req.params.itemId}`,
        req.body,
        fwd(req)
      )
    );
  }
);

router.delete(
  '/qc/templates/:id/items/:itemId',
  authenticate,
  checkPermission('qc.manage'),
  async (req, res) => {
    await handle(res, () =>
      client.delete(
        `/purchase/qc/templates/${req.params.id}/items/${req.params.itemId}`,
        fwd(req)
      )
    );
  }
);

export default router;