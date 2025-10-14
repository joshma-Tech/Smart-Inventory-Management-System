import express from 'express';
import axios from 'axios';
import { verifyToken as authenticate } from '../middleware/auth.js';
import checkPermission from '../middleware/checkpermission.js';

const router = express.Router();
const BASE = process.env.CUSTOMER_URL || 'http://customer-backend:3222';

async function forward(req, res, method, path) {
  try {
    const url = `${BASE}${path}`;
    const { data, status } = await axios({
      method,
      url,
      params: method === 'get' ? req.query : undefined,
      data: method !== 'get' ? req.body : undefined,
      headers: {
        Authorization: req.token ? `Bearer ${req.token}` : (req.headers.authorization || ''),
        Cookie: req.headers.cookie || '',
        'content-type': 'application/json',
      },
      validateStatus: () => true,
    });
    res.status(status).json(data);
  } catch (e) {
    console.error('API-GW customer proxy error:', e.message);
    res.status(502).json({ ok: false, message: 'Customer service unavailable' });
  }
}

// ping/health
router.get('/ping', (_req, res) => res.json({ ok: true, svc: 'api-gateway/customer' }));
router.get('/health', (req, res) => forward(req, res, 'get', '/health'));

/* ===== Customers ===== */
router.get('/list',
  authenticate, checkPermission('customer.list'),
  (req, res) => forward(req, res, 'get', '/customer/list')
);
router.get('/view/:id',
  authenticate, checkPermission('customer.view'),
  (req, res) => forward(req, res, 'get', `/customer/view/${req.params.id}`)
);
router.post('/create',
  authenticate, checkPermission('customer.create'),
  (req, res) => forward(req, res, 'post', '/customer/create')
);
router.put('/update/:id',
  authenticate, checkPermission('customer.edit'),
  (req, res) => forward(req, res, 'put', `/customer/update/${req.params.id}`)
);
router.delete('/delete/:id',
  authenticate, checkPermission('customer.delete'),
  (req, res) => forward(req, res, 'delete', `/customer/delete/${req.params.id}`)
);
router.get('/export',
  authenticate, checkPermission('customer.export'),
  (req, res) => forward(req, res, 'get', '/customer/export')
);

/* ===== Branches (reuse same 6 perms) ===== */
router.get('/branch/list',
  authenticate, checkPermission('customer.view'),
  (req, res) => forward(req, res, 'get', '/customer/branch/list')
);
router.post('/branch/create',
  authenticate, checkPermission('customer.create'),
  (req, res) => forward(req, res, 'post', '/customer/branch/create')
);
router.put('/branch/update/:id',
  authenticate, checkPermission('customer.edit'),
  (req, res) => forward(req, res, 'put', `/customer/branch/update/${req.params.id}`)
);
router.delete('/branch/delete/:id',
  authenticate, checkPermission('customer.delete'),
  (req, res) => forward(req, res, 'delete', `/customer/branch/delete/${req.params.id}`)
);

/* ===== Shipping locations ===== */
router.get('/shipping/list',
  authenticate, checkPermission('customer.view'),
  (req, res) => forward(req, res, 'get', '/customer/shipping/list')
);
router.post('/shipping/create',
  authenticate, checkPermission('customer.create'),
  (req, res) => forward(req, res, 'post', '/customer/shipping/create')
);
router.put('/shipping/update/:id',
  authenticate, checkPermission('customer.edit'),
  (req, res) => forward(req, res, 'put', `/customer/shipping/update/${req.params.id}`)
);
router.delete('/shipping/delete/:id',
  authenticate, checkPermission('customer.delete'),
  (req, res) => forward(req, res, 'delete', `/customer/shipping/delete/${req.params.id}`)
);

/* ===== Contacts & links ===== */
router.get('/contact/list',
  authenticate, checkPermission('customer.view'),
  (req, res) => forward(req, res, 'get', '/customer/contact/list')
);
router.get('/contact/links',
  authenticate, checkPermission('customer.view'),
  (req, res) => forward(req, res, 'get', '/customer/contact/links')
);
router.post('/contact/create',
  authenticate, checkPermission('customer.create'),
  (req, res) => forward(req, res, 'post', '/customer/contact/create')
);
router.delete('/contact/delete/:id',
  authenticate, checkPermission('customer.delete'),
  (req, res) => forward(req, res, 'delete', `/customer/contact/delete/${req.params.id}`)
);
router.post('/contact/link',
  authenticate, checkPermission('customer.edit'),
  (req, res) => forward(req, res, 'post', '/customer/contact/link')
);
router.post('/contact/unlink',
  authenticate, checkPermission('customer.edit'),
  (req, res) => forward(req, res, 'post', '/customer/contact/unlink')
);

// ===== Count (read-only; reuse "customer.view") =====
router.get('/count',
  authenticate, checkPermission('customer.view'),
  (req, res) => forward(req, res, 'get', '/customer/count')   // supports ?status=active
);


export default router;