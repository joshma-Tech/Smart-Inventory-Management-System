import express from 'express';
import axios from 'axios';
import { verifyToken as authenticate } from '../middleware/auth.js';
import checkPermission from '../middleware/checkpermission.js';

const router = express.Router();
const BASE = process.env.PRODUCT_URL || 'http://product-service:3001';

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
    console.error('API-GW product proxy error:', e.message);
    res.status(502).json({ ok: false, message: 'Product service unavailable' });
  }
}

// ping/health (no auth, like others)
router.get('/ping', (_req, res) => res.json({ ok: true, svc: 'api-gateway/product' }));
router.get('/health', (req, res) => forward(req, res, 'get', '/health'));

// products
router.get('/products', authenticate, checkPermission('product.list'), (req, res) => forward(req, res, 'get', '/products'));
router.post('/products', authenticate, checkPermission('product.create'), (req, res) => forward(req, res, 'post', '/products'));
router.get('/products/:id', authenticate, checkPermission('product.view'), (req, res) => forward(req, res, 'get', `/products/${req.params.id}`));
router.put('/products/:id', authenticate, checkPermission('product.edit'), (req, res) => forward(req, res, 'put', `/products/${req.params.id}`));
router.delete('/products/:id', authenticate, checkPermission('product.delete'), (req, res) => forward(req, res, 'delete', `/products/${req.params.id}`));
router.post('/products/:id/publish', authenticate, checkPermission('product.publish'), (req, res) => forward(req, res, 'post', `/products/${req.params.id}/publish`));

// supplier links
router.get('/products/:id/suppliers', authenticate, checkPermission('product.suppliers.view'), (req, res) => forward(req, res, 'get', `/products/${req.params.id}/suppliers`));
router.post('/products/:id/suppliers', authenticate, checkPermission('product.suppliers.edit'), (req, res) => forward(req, res, 'post', `/products/${req.params.id}/suppliers`));
router.delete('/products/:id/suppliers/:supplierId', authenticate, checkPermission('product.suppliers.edit'), (req, res) => forward(req, res, 'delete', `/products/${req.params.id}/suppliers/${req.params.supplierId}`));
router.post('/products/:id/suppliers/:supplierId/primary', authenticate, checkPermission('product.suppliers.edit'), (req, res) => forward(req, res, 'post', `/products/${req.params.id}/suppliers/${req.params.supplierId}/primary`));
router.post('/products/:id/suppliers/:supplierId/confirm-link', authenticate, checkPermission('po.confirm'), (req, res) => forward(req, res, 'post', `/products/${req.params.id}/suppliers/${req.params.supplierId}/confirm-link`));
// variants
router.get('/products/:id/variants', authenticate, checkPermission('variant.list'), (req, res) => forward(req, res, 'get', `/products/${req.params.id}/variants`));
router.post('/variants', authenticate, checkPermission('variant.create'), (req, res) => forward(req, res, 'post', '/variants'));
router.put('/variants/:id', authenticate, checkPermission('variant.edit'), (req, res) => forward(req, res, 'put', `/variants/${req.params.id}`));
router.delete('/variants/:id', authenticate, checkPermission('variant.delete'),
  (req, res) => forward(req, res, 'delete', `/variants/${req.params.id}`)
);
//router.put('/variants/:id/active', authenticate, checkPermission('variant.activate'), (req, res) => forward(req, res, 'put', `/variants/${req.params.id}/active`));

// UOMs
router.get('/products/:id/uoms', authenticate, checkPermission('uom.view'), (req, res) => forward(req, res, 'get', `/products/${req.params.id}/uoms`));
router.put('/products/:id/uoms', authenticate, checkPermission('uom.edit'), (req, res) => forward(req, res, 'put', `/products/${req.params.id}/uoms`));

// Pricebook
router.get('/products/:id/pricebook', authenticate, checkPermission('pricebook.view'), (req, res) => forward(req, res, 'get', `/products/${req.params.id}/pricebook`));
router.put('/products/:id/pricebook', authenticate, checkPermission('pricebook.edit'), (req, res) => forward(req, res, 'put', `/products/${req.params.id}/pricebook`));

// HSN-GST map
router.get('/hsn-gst', authenticate, checkPermission('hsn.view'), (req, res) => forward(req, res, 'get', '/hsn-gst'));
router.get('/hsn-gst/:hsn', authenticate, checkPermission('hsn.view'), (req, res) => forward(req, res, 'get', `/hsn-gst/${req.params.hsn}`));
router.post('/hsn-gst', authenticate, checkPermission('hsn.create'), (req, res) => forward(req, res, 'post', '/hsn-gst'));
router.put('/hsn-gst/:hsn', authenticate, checkPermission('hsn.edit'), (req, res) => forward(req, res, 'put', `/hsn-gst/${req.params.hsn}`));
router.delete('/hsn-gst/:hsn', authenticate, checkPermission('hsn.delete'), (req, res) => forward(req, res, 'delete', `/hsn-gst/${req.params.hsn}`));


// meta refs
router.get('/departments', authenticate, (req,res)=>forward(req,res,'get','/departments'));
router.post('/departments', authenticate, (req,res)=>forward(req,res,'post','/departments'));
router.get('/categories', authenticate, (req,res)=>forward(req,res,'get','/categories'));
router.post('/categories', authenticate, (req,res)=>forward(req,res,'post','/categories'));
router.get('/brands', authenticate, (req,res)=>forward(req,res,'get','/brands'));
router.post('/brands', authenticate, (req,res)=>forward(req,res,'post','/brands'));

// routes/product.js
router.get('/colors',        authenticate, (req,res)=>forward(req,res,'get',  '/colors'));
router.post('/colors',       authenticate, (req,res)=>forward(req,res,'post', '/colors'));
router.put('/colors/:id',    authenticate, (req,res)=>forward(req,res,'put',  `/colors/${req.params.id}`));
router.delete('/colors/:id', authenticate, (req,res)=>forward(req,res,'delete',`/colors/${req.params.id}`));

// COUNT (total products)
router.get(
  '/products/count',
  authenticate,
  checkPermission('product.list'), // or whatever you used for listing
  async (req, res) => {
    try {
      const r = await client.get('/products/count', { ...fwd(req), params: req.query });
      res.status(r.status).json(r.data);
    } catch (e) {
      res
        .status(e.response?.status || 500)
        .json(e.response?.data || { error: e.message });
    }
  }
);

export default router;