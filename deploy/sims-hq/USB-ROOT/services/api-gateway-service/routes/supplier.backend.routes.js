import express from 'express';
import axios from 'axios';
import { verifyToken as authenticate } from '../middleware/auth.js';
import checkPermission from '../middleware/checkpermission.js';

const router = express.Router();
const client = axios.create({ baseURL: 'http://supplier-backend:3220', timeout: 8000 });
const fwd = (req) => ({ headers: { Authorization: req.headers.authorization || '' } });

// ping (public)
router.get('/ping', async (req, res) => {
  try { const r = await client.get('/health'); res.status(r.status).json(r.data); }
  catch (e) { res.status(e.response?.status || 500).json(e.response?.data || { error: e.message }); }
});

// create
router.post('/create', authenticate, checkPermission('supplier.create'), async (req, res) => {
  try { const r = await client.post('/suppliers', req.body, fwd(req)); res.status(r.status).json(r.data); }
  catch (e) { res.status(e.response?.status || 500).json(e.response?.data || { error: e.message }); }
});

// list (passes query params: page, limit, q, status)
router.get('/list', authenticate, checkPermission('supplier.list'), async (req, res) => {
  try { const r = await client.get('/suppliers', { ...fwd(req), params: req.query }); res.status(r.status).json(r.data); }
  catch (e) { res.status(e.response?.status || 500).json(e.response?.data || { error: e.message }); }
});

// view one
router.get('/view/:id', authenticate, checkPermission('supplier.view'), async (req, res) => {
  try { const r = await client.get(`/suppliers/${req.params.id}`, fwd(req)); res.status(r.status).json(r.data); }
  catch (e) { res.status(e.response?.status || 500).json(e.response?.data || { error: e.message }); }
});

// update
router.put('/update/:id', authenticate, checkPermission('supplier.update'), async (req, res) => {
  try { const r = await client.put(`/suppliers/${req.params.id}`, req.body, fwd(req)); res.status(r.status).json(r.data); }
  catch (e) { res.status(e.response?.status || 500).json(e.response?.data || { error: e.message }); }
});

// delete
router.delete('/delete/:id', authenticate, checkPermission('supplier.delete'), async (req, res) => {
  try { const r = await client.delete(`/suppliers/${req.params.id}`, fwd(req)); res.status(r.status).json(r.data); }
  catch (e) { res.status(e.response?.status || 500).json(e.response?.data || { error: e.message }); }
});

export default router;