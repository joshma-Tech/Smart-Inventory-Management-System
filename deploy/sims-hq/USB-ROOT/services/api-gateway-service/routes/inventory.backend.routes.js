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
      client.get(`/inventory/location/breadcrumbs/${encodeURIComponent(req.params.id)}`, fwd(req))
    );
  }
);

router.get(
  '/location/check/code/:full_code',
  authenticate,
  checkPermission('inventory.locations.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get(
        `/inventory/location/check/code/${encodeURIComponent(req.params.full_code)}`,
        fwd(req)
      )
    );
  }
);

router.get(
  '/location/:id',
  authenticate,
  checkPermission('inventory.locations.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get(`/inventory/location/${encodeURIComponent(req.params.id)}`, fwd(req))
    );
  }
);

router.get(
  '/location/stats',
  authenticate,
  checkPermission('inventory.locations.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/inventory/location/stats', { ...fwd(req), params: req.query })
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
      client.put(`/inventory/location/${encodeURIComponent(req.params.id)}`, req.body, fwd(req))
    );
  }
);

router.delete(
  '/location/:id',
  authenticate,
  checkPermission('inventory.locations.delete'),
  async (req, res) => {
    await handle(res, () =>
      client.delete(`/inventory/location/${encodeURIComponent(req.params.id)}`, fwd(req))
    );
  }
);

router.post(
  '/location/:id/restore',
  authenticate,
  checkPermission('inventory.locations.edit'),
  async (req, res) => {
    await handle(res, () =>
      client.post(`/inventory/location/${encodeURIComponent(req.params.id)}/restore`, req.body, fwd(req))
    );
  }
);

/* ================= PUT-AWAY (mounted under /inventory) ================= */
/* ---- Opening (Create / Edit / Delete / Utility check) ---- */

// Create (commit) opening put-away
router.post(
  '/putaway/opening/commit',
  authenticate,
  checkPermission('inventory.putaway.create'),
  async (req, res) => {
    await handle(res, () =>
      client.post('/inventory/putaway/opening/commit', req.body, fwd(req))
    );
  }
);

// Update opening batch
router.put(
  '/putaway/opening/:batch_id',
  authenticate,
  checkPermission('inventory.putaway.edit'),
  async (req, res) => {
    await handle(res, () =>
      client.put(
        `/inventory/putaway/opening/${encodeURIComponent(req.params.batch_id)}`,
        req.body,
        fwd(req)
      )
    );
  }
);

// Delete opening batch
router.delete(
  '/putaway/opening/:batch_id',
  authenticate,
  checkPermission('inventory.putaway.delete'),
  async (req, res) => {
    await handle(res, () =>
      client.delete(
        `/inventory/putaway/opening/${encodeURIComponent(req.params.batch_id)}`,
        fwd(req)
      )
    );
  }
);

// Utility: check if a product+variant already has opening stock
router.post(
  '/putaway/opening/check',
  authenticate,
  checkPermission('inventory.putaway.view'),
  async (req, res) => {
    await handle(res, () =>
      client.post('/inventory/putaway/opening/check', req.body, fwd(req))
    );
  }
);

/* ---- Receiving (Create / Bulk / Edit / Delete) ---- */

// Commit receiving put-away for a GRN line
router.post(
  '/putaway/receiving/:grn_line_id/commit',
  authenticate,
  checkPermission('inventory.putaway.create'),
  async (req, res) => {
    await handle(res, () =>
      client.post(
        `/inventory/putaway/receiving/${encodeURIComponent(req.params.grn_line_id)}/commit`,
        req.body,
        fwd(req)
      )
    );
  }
);

// Bulk commit receiving (optional)
router.post(
  '/putaway/receiving/commit-bulk',
  authenticate,
  checkPermission('inventory.putaway.create'),
  async (req, res) => {
    await handle(res, () =>
      client.post('/inventory/putaway/receiving/commit-bulk', req.body, fwd(req))
    );
  }
);

// Update a receiving batch
router.put(
  '/putaway/receiving/:batch_id',
  authenticate,
  checkPermission('inventory.putaway.edit'),
  async (req, res) => {
    await handle(res, () =>
      client.put(
        `/inventory/putaway/receiving/${encodeURIComponent(req.params.batch_id)}`,
        req.body,
        fwd(req)
      )
    );
  }
);

// Delete a receiving batch
router.delete(
  '/putaway/receiving/:batch_id',
  authenticate,
  checkPermission('inventory.putaway.delete'),
  async (req, res) => {
    await handle(res, () =>
      client.delete(
        `/inventory/putaway/receiving/${encodeURIComponent(req.params.batch_id)}`,
        fwd(req)
      )
    );
  }
);

/* ---- Batches / Audit / Export ---- */

// List batches
router.get(
  '/putaway/batches',
  authenticate,
  checkPermission('inventory.putaway.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/inventory/putaway/batches', { ...fwd(req), params: req.query })
    );
  }
);

// Get batch by id
router.get(
  '/putaway/batches/:id',
  authenticate,
  checkPermission('inventory.putaway.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get(
        `/inventory/putaway/batches/${encodeURIComponent(req.params.id)}`,
        fwd(req)
      )
    );
  }
);

// Export batch (CSV/Excel/PDF)
router.get(
  '/putaway/batches/:id/export',
  authenticate,
  checkPermission('inventory.putaway.export'),
  async (req, res) => {
    await handle(res, () =>
      client.get(
        `/inventory/putaway/batches/${encodeURIComponent(req.params.id)}/export`,
        { ...fwd(req), params: req.query }
      )
    );
  }
);

/* ---- Splits (view/edit/delete) ---- */

// List splits for a batch
router.get(
  '/putaway/batches/:id/splits',
  authenticate,
  checkPermission('inventory.putaway.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get(
        `/inventory/putaway/batches/${encodeURIComponent(req.params.id)}/splits`,
        { ...fwd(req), params: req.query }
      )
    );
  }
);

// Update a split
router.put(
  '/putaway/splits/:id',
  authenticate,
  checkPermission('inventory.putaway.edit'),
  async (req, res) => {
    await handle(res, () =>
      client.put(
        `/inventory/putaway/splits/${encodeURIComponent(req.params.id)}`,
        req.body,
        fwd(req)
      )
    );
  }
);

// Delete a split
router.delete(
  '/putaway/splits/:id',
  authenticate,
  checkPermission('inventory.putaway.delete'),
  async (req, res) => {
    await handle(res, () =>
      client.delete(
        `/inventory/putaway/splits/${encodeURIComponent(req.params.id)}`,
        fwd(req)
      )
    );
  }
);

/* ================= INVENTORY MANAGEMENT (mounted under /inventory) ================= */

// Get current stock (balances + buckets)
router.get(
  '/management/stock',
  authenticate,
  checkPermission('inventory.management.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/inventory/management/stock', { ...fwd(req), params: req.query })
    );
  }
);

// Create a transfer (move stock between locations)
router.post(
  '/management/transfer',
  authenticate,
  checkPermission('inventory.management.create'),
  async (req, res) => {
    await handle(res, () =>
      client.post('/inventory/management/transfer', req.body, fwd(req))
    );
  }
);

// Transfer history
router.get(
  '/management/history',
  authenticate,
  checkPermission('inventory.management.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/inventory/management/history', { ...fwd(req), params: req.query })
    );
  }
);

// Export history (CSV) — note: bypass generic JSON handler to preserve headers
router.get(
  '/management/export',
  authenticate,
  checkPermission('inventory.management.export'),
  async (req, res) => {
    try {
      const r = await client.get('/inventory/management/export', {
        ...fwd(req),
        params: req.query,
        responseType: 'arraybuffer',
      });
      res.set('content-type', r.headers['content-type'] || 'text/csv; charset=utf-8');
      if (r.headers['content-disposition']) {
        res.set('content-disposition', r.headers['content-disposition']);
      }
      res.status(r.status).send(r.data);
    } catch (e) {
      res
        .status(e.response?.status || 500)
        .json(e.response?.data || { error: e.message });
    }
  }
);

// Map hierarchy for the floor→zone→rack→shelf UI
router.get(
  '/management/map',
  authenticate,
  checkPermission('inventory.management.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/inventory/management/map', { ...fwd(req), params: req.query })
    );
  }
);

/* ================= INVENTORY › STATUS CHANGE (mounted under /inventory/status-change) ================= */

// LIST history
router.get(
  '/status-change',
  authenticate,
  checkPermission('inventory.status_change.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/inventory/status-change', { ...fwd(req), params: req.query })
    );
  }
);

// CREATE status change (same shelf)
router.post(
  '/status-change',
  authenticate,
  checkPermission('inventory.status_change.create'),
  async (req, res) => {
    await handle(res, () =>
      client.post('/inventory/status-change', req.body, fwd(req))
    );
  }
);

// UPDATE note / reason on a status-change row
router.put(
  '/status-change/:id',
  authenticate,
  checkPermission('inventory.status_change.edit'),
  async (req, res) => {
    await handle(res, () =>
      client.put(`/inventory/status-change/${encodeURIComponent(req.params.id)}`, req.body, fwd(req))
    );
  }
);

// DELETE (if/when you implement reversal)
router.delete(
  '/status-change/:id',
  authenticate,
  checkPermission('inventory.status_change.delete'),
  async (req, res) => {
    await handle(res, () =>
      client.delete(`/inventory/status-change/${encodeURIComponent(req.params.id)}`, fwd(req))
    );
  }
);

// EXPORT CSV
router.get(
  '/status-change/export',
  authenticate,
  checkPermission('inventory.status_change.export'),
  async (req, res) => {
    try {
      const r = await client.get('/inventory/status-change/export', {
        ...fwd(req),
        params: req.query,
        responseType: 'arraybuffer',
      });
      res.set('content-type', r.headers['content-type'] || 'text/csv; charset=utf-8');
      if (r.headers['content-disposition']) {
        res.set('content-disposition', r.headers['content-disposition']);
      }
      res.status(r.status).send(r.data);
    } catch (e) {
      res
        .status(e.response?.status || 500)
        .json(e.response?.data || { error: e.message });
    }
  }
);

/* ================= INVENTORY › MANUAL ADD (mounted under /inventory/manual-add) ================= */

// LIST
router.get(
  '/manual-add',
  authenticate,
  checkPermission('inventory.manual_add.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/inventory/manual-add', { ...fwd(req), params: req.query })
    );
  }
);

// CREATE
router.post(
  '/manual-add',
  authenticate,
  checkPermission('inventory.manual_add.create'),
  async (req, res) => {
    await handle(res, () =>
      client.post('/inventory/manual-add', req.body, fwd(req))
    );
  }
);

// UPDATE
router.put(
  '/manual-add/:id',
  authenticate,
  checkPermission('inventory.manual_add.edit'),
  async (req, res) => {
    await handle(res, () =>
      client.put(
        `/inventory/manual-add/${encodeURIComponent(req.params.id)}`,
        req.body,
        fwd(req)
      )
    );
  }
);

// DELETE
router.delete(
  '/manual-add/:id',
  authenticate,
  checkPermission('inventory.manual_add.delete'),
  async (req, res) => {
    await handle(res, () =>
      client.delete(
        `/inventory/manual-add/${encodeURIComponent(req.params.id)}`,
        fwd(req)
      )
    );
  }
);

// EXPORT CSV
router.get(
  '/manual-add/export',
  authenticate,
  checkPermission('inventory.manual_add.export'),
  async (req, res) => {
    try {
      const r = await client.get('/inventory/manual-add/export', {
        ...fwd(req),
        params: req.query,
        responseType: 'arraybuffer',
      });
      res.set('content-type', r.headers['content-type'] || 'text/csv; charset=utf-8');
      if (r.headers['content-disposition']) {
        res.set('content-disposition', r.headers['content-disposition']);
      }
      res.status(r.status).send(r.data);
    } catch (e) {
      res.status(e.response?.status || 500)
         .json(e.response?.data || { error: e.message });
    }
  }
);


/* ================= INVENTORY › REMOVE DAMAGED (mounted under /inventory) ================= */

// CREATE: remove damaged stock (write-off SCRAP with image proof)
/* ================= INVENTORY › REMOVE DAMAGED (mounted under /inventory) ================= */

// CREATE write-off from DAMAGED (SCRAP)
router.post(
  '/remove-damaged',
  authenticate,
  checkPermission('inventory.remove_damaged.create'),
  async (req, res) => {
    await handle(res, () =>
      client.post('/inventory/remove-damaged', req.body, fwd(req))
    );
  }
);

/* ================= INVENTORY › RULES (mounted under /inventory) ================= */

// LIST (read)
router.get(
  '/rules',
  authenticate,
  checkPermission('inventory.rules.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/inventory/rules', { ...fwd(req), params: req.query })
    );
  }
);

// CREATE
router.post(
  '/rules',
  authenticate,
  checkPermission('inventory.rules.edit'),
  async (req, res) => {
    await handle(res, () =>
      client.post('/inventory/rules', req.body, fwd(req))
    );
  }
);

// UPDATE
router.put(
  '/rules/:id',
  authenticate,
  checkPermission('inventory.rules.edit'),
  async (req, res) => {
    await handle(res, () =>
      client.put(`/inventory/rules/${encodeURIComponent(req.params.id)}`, req.body, fwd(req))
    );
  }
);

// DELETE
router.delete(
  '/rules/:id',
  authenticate,
  checkPermission('inventory.rules.delete'),
  async (req, res) => {
    await handle(res, () =>
      client.delete(`/inventory/rules/${encodeURIComponent(req.params.id)}`, fwd(req))
    );
  }
);

// EXPORT (CSV) — preserve headers
router.get(
  '/rules/export',
  authenticate,
  checkPermission('inventory.rules.export'),
  async (req, res) => {
    try {
      const r = await client.get('/inventory/rules/export', {
        ...fwd(req),
        params: req.query,
        responseType: 'arraybuffer',
      });
      res.set('content-type', r.headers['content-type'] || 'text/csv; charset=utf-8');
      if (r.headers['content-disposition']) {
        res.set('content-disposition', r.headers['content-disposition']);
      }
      res.status(r.status).send(r.data);
    } catch (e) {
      res.status(e.response?.status || 500)
         .json(e.response?.data || { error: e.message });
    }
  }
);

// Resolve single (read-only)
router.get(
  '/rules/resolve',
  authenticate,
  checkPermission('inventory.rules.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/inventory/rules/resolve', { ...fwd(req), params: req.query })
    );
  }
);

// Bulk evaluate (read-only, POST just for payload size)
router.post(
  '/rules/evaluate',
  authenticate,
  checkPermission('inventory.rules.view'),
  async (req, res) => {
    await handle(res, () =>
      client.post('/inventory/rules/evaluate', req.body, fwd(req))
    );
  }
);

/* ================= INVENTORY › LEDGER (mounted under /inventory) ================= */

// LIST entries (with filters via query)
router.get(
  '/ledger/entries',
  authenticate,
  checkPermission('inventory.ledger.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/inventory/ledger/entries', { ...fwd(req), params: req.query })
    );
  }
);

// KPIs / stats for current filters
router.get(
  '/ledger/stats',
  authenticate,
  checkPermission('inventory.ledger.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/inventory/ledger/stats', { ...fwd(req), params: req.query })
    );
  }
);

// EXPORT CSV (preserve headers)
router.get(
  '/ledger/export',
  authenticate,
  checkPermission('inventory.ledger.export'),
  async (req, res) => {
    try {
      const r = await client.get('/inventory/ledger/export', {
        ...fwd(req),
        params: req.query,
        responseType: 'arraybuffer',
      });
      res.set('content-type', r.headers['content-type'] || 'text/csv; charset=utf-8');
      if (r.headers['content-disposition']) {
        res.set('content-disposition', r.headers['content-disposition']);
      }
      res.status(r.status).send(r.data);
    } catch (e) {
      res.status(e.response?.status || 500)
         .json(e.response?.data || { error: e.message });
    }
  }
);

// (Optional) single row detail
router.get(
  '/ledger/:id',
  authenticate,
  checkPermission('inventory.ledger.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get(`/inventory/ledger/${encodeURIComponent(req.params.id)}`, fwd(req))
    );
  }
);

/* ================= PRODUCT INSIGHTS (mounted under /inventory/insights) ================= */

// Topline chips (all products)
router.get(
  '/insights/product-insights/topline',
  authenticate,
  checkPermission('inventory.product_insights.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/inventory/insights/product-insights/topline', {
        ...fwd(req),
        params: req.query,
      })
    );
  }
);

// One product/variant insights
router.get(
  '/insights/products/:product_id/insights',
  authenticate,
  checkPermission('inventory.product_insights.view'),
  async (req, res) => {
    const id = encodeURIComponent(req.params.product_id);
    await handle(res, () =>
      client.get(`/inventory/insights/products/${id}/insights`, {
        ...fwd(req),
        params: req.query,
      })
    );
  }
);

// PDF export (stream bytes, preserve headers)
router.get(
  '/insights/products/:product_id/report.pdf',
  authenticate,
  checkPermission('inventory.product_insights.export'),
  async (req, res) => {
    try {
      const id = encodeURIComponent(req.params.product_id);
      const r = await client.get(`/inventory/insights/products/${id}/report.pdf`, {
    ...fwd(req),
    params: req.query,
    responseType: 'arraybuffer',
    timeout: 30000, // PDFs need a bit more headroom
  });
      res.set('content-type', r.headers['content-type'] || 'application/pdf');
      if (r.headers['content-disposition']) {
        res.set('content-disposition', r.headers['content-disposition']);
      }
      res.status(r.status).send(r.data);
    } catch (e) {
      res
        .status(e.response?.status || 500)
        .json(e.response?.data || { error: e.message });
    }
  }
);

// Get quick sellable (on-hand) for many (product,variant) at a location
router.get(
  '/management/sellable',
  authenticate,
  checkPermission('inventory.management.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/inventory/management/sellable', {
        ...fwd(req),
        params: req.query, // expects: { location_id, keys: "p1:v1,p2:null,..." }
      })
    );
  }
);

// Fulfill a paid sale (greedy pick -> OUT ledgers)
router.post(
  '/management/sales/fulfill',
  authenticate,
  checkPermission('inventory.management.create'),
  async (req, res) => {
    await handle(res, () =>
      client.post('/inventory/management/sales/fulfill', req.body, fwd(req))
    );
  }
);

// ALERTS (read-only)
router.get(
  '/rules/alerts/min',
  authenticate,
  checkPermission('inventory.rules.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/inventory/rules/alerts/min', { ...fwd(req), params: req.query })
    );
  }
);

router.get(
  '/rules/alerts/dead',
  authenticate,
  checkPermission('inventory.rules.view'),
  async (req, res) => {
    await handle(res, () =>
      client.get('/inventory/rules/alerts/dead', { ...fwd(req), params: req.query })
    );
  }
);



export default router;