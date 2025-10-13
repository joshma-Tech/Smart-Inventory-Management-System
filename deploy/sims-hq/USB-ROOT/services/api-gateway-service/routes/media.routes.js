// services/api-gateway-service/routes/media.routes.js
import express from 'express';
import multer from 'multer';
import crypto from 'crypto';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { verifyToken as authenticate } from '../middleware/auth.js';
import checkPermission from '../middleware/checkpermission.js';

export const productMedia   = express.Router();
export const purchaseMedia  = express.Router();
export const inventoryMedia = express.Router();
export const companyMedia   = express.Router();
export const customerMedia  = express.Router();

/* ---------- S3 / MinIO client ---------- */
const s3 = new S3Client({
  endpoint: process.env.MINIO_ENDPOINT,          // e.g. http://minio:9000
  region: process.env.MINIO_REGION || 'us-east-1',
  forcePathStyle: true,                          // required for MinIO
  credentials: {
    accessKeyId: process.env.MINIO_ACCESS_KEY,
    secretAccessKey: process.env.MINIO_SECRET_KEY,
  },
});

/* ---------- buckets & limits ---------- */
const BUCKET            = process.env.MINIO_BUCKET;                        // product images
const ASSET_BUCKET      = process.env.MINIO_ASSET_BUCKET || BUCKET;        // public assets
const PO_BUCKET         = process.env.MINIO_PO_BUCKET || 'po-attachments'; // PO attachments
const GRN_BUCKET        = process.env.MINIO_GRN_BUCKET || 'grn-uploads';   // GRN attachments
const INVENTORY_BUCKET  = process.env.MINIO_INVENTORY_BUCKET || 'inventory-attachments';
const COMPANY_BUCKET    = process.env.MINIO_COMPANY_BUCKET || 'company-logos';
const CUSTOMER_BUCKET   = process.env.MINIO_CUSTOMER_BUCKET || 'customer-images';

/* ---------- upload middleware ---------- */
const ALLOWED = new Set([
  'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif','image/svg+xml',
  'application/pdf'
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
  fileFilter: (_req, file, cb) =>
    ALLOWED.has(file.mimetype) ? cb(null, true) : cb(new Error('Only JPG/PNG/WEBP/HEIC/PDF allowed')),
});

const parseUpload = (req, res, next) =>
  upload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ ok: false, message: err.message });
    next();
  });

/* ---------- key builders ---------- */
function makeKey(originalname, buffer) {
  const ext  = (originalname?.split('.').pop() || 'bin').toLowerCase();
  const hash = crypto.createHash('sha1').update(buffer).digest('hex').slice(0, 16);
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `products/${y}/${m}/${day}/${hash}.${ext}`;
}
function makePoKey(poNumber, originalname, buffer) {
  const ext  = (originalname?.split('.').pop() || 'bin').toLowerCase();
  const hash = crypto.createHash('sha1').update(buffer).digest('hex').slice(0, 16);
  const safe = String(poNumber || 'UNASSIGNED').replace(/[^A-Za-z0-9_\-]/g, '');
  return `purchase-orders/${safe}/${hash}.${ext}`;
}
function makeGrnKey(grnId, originalname, buffer) {
  const ext  = (originalname?.split('.').pop() || 'bin').toLowerCase();
  const hash = crypto.createHash('sha1').update(buffer).digest('hex').slice(0, 16);
  const safe = String(grnId || 'UNASSIGNED').replace(/[^A-Za-z0-9_\-]/g, '');
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `grn/${y}/${m}/${day}/${safe}/${hash}.${ext}`;
}
function makeInventoryKey(scope, refId, originalname, buffer) {
  const ext  = (originalname?.split('.').pop() || 'bin').toLowerCase();
  const hash = crypto.createHash('sha1').update(buffer).digest('hex').slice(0, 16);
  const safeScope = String(scope || 'misc').replace(/[^A-Za-z0-9_\-]/g, '').toLowerCase();
  const safeRef   = String(refId || 'unassigned').replace(/[^A-Za-z0-9_\-]/g, '');
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `inventory/${safeScope}/${safeRef}/${y}/${m}/${day}/${hash}.${ext}`;
}

function makeCompanyLogoKey(companyId, originalname, buffer) {
  const ext  = (originalname?.split('.').pop() || 'bin').toLowerCase();
  const hash = crypto.createHash('sha1').update(buffer).digest('hex').slice(0, 16);
  const safeId = String(companyId || 'default').replace(/[^A-Za-z0-9_\-]/g, '');
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `companies/${safeId}/${y}/${m}/${day}/${hash}.${ext}`;
}
function makeCustomerImageKey(customerId, originalname, buffer) {
  const ext  = (originalname?.split('.').pop() || 'bin').toLowerCase();
  const hash = crypto.createHash('sha1').update(buffer).digest('hex').slice(0, 16);
  const safeId = String(customerId || 'default').replace(/[^A-Za-z0-9_\-]/g, '');
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `customers/${safeId}/${y}/${m}/${day}/${hash}.${ext}`;
}

/* =========================
   PRODUCT (/product/…)
   ========================= */

// PUBLIC ASSET READ
productMedia.get(/^\/media\/public\/assets\/(.+)$/, async (req, res) => {
  try {
    const Key = decodeURIComponent(req.params[0] || '');
    const obj = await s3.send(new GetObjectCommand({ Bucket: ASSET_BUCKET, Key }));
    if (obj.ContentType) res.setHeader('Content-Type', obj.ContentType);
    res.setHeader('Cache-Control', obj.CacheControl || 'public, max-age=31536000, immutable');
    if (obj.ContentLength) res.setHeader('Content-Length', String(obj.ContentLength));
    if (obj.ETag) res.setHeader('ETag', obj.ETag.replace(/"/g, ''));
    if (obj.LastModified) res.setHeader('Last-Modified', obj.LastModified.toUTCString());
    obj.Body.pipe(res);
  } catch (err) {
    console.error('media.public get error:', err);
    res.status(404).json({ ok: false, message: 'Not found' });
  }
});

// PRODUCT IMAGE UPLOAD
productMedia.post(
  '/media/upload',
  authenticate,
  checkPermission('media.upload'),
  parseUpload,
  async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ ok: false, message: 'file is required' });
      const { buffer, mimetype, originalname } = req.file;
      const Key = makeKey(originalname, buffer);
      await s3.send(new PutObjectCommand({
        Bucket: BUCKET, Key, Body: buffer,
        ContentType: mimetype || 'application/octet-stream',
        CacheControl: 'public, max-age=31536000, immutable',
      }));
      res.status(201).json({ ok: true, key: Key, url: `/product/media/${encodeURIComponent(Key)}` });
    } catch (err) {
      console.error('media.upload error:', err);
      res.status(400).json({ ok: false, message: err?.message || 'Upload failed' });
    }
  }
);

// PRODUCT IMAGE READ
productMedia.get(
  /^\/media\/(.+)$/,
  authenticate,
  checkPermission('media.read'),
  async (req, res) => {
    try {
      const Key = decodeURIComponent(req.params[0] || '');
      const obj = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key }));
      if (obj.ContentType) res.setHeader('Content-Type', obj.ContentType);
      res.setHeader('Cache-Control', obj.CacheControl || 'public, max-age=31536000, immutable');
      if (obj.ContentLength) res.setHeader('Content-Length', String(obj.ContentLength));
      if (obj.ETag) res.setHeader('ETag', obj.ETag.replace(/"/g, ''));
      if (obj.LastModified) res.setHeader('Last-Modified', obj.LastModified.toUTCString());
      obj.Body.pipe(res);
    } catch (err) {
      console.error('media.get error:', err);
      res.status(404).json({ ok: false, message: 'Not found' });
    }
  }
);

/* =========================
   PURCHASE (/purchase/…)
   ========================= */

// PO ATTACHMENT UPLOAD
purchaseMedia.post(
  '/media/upload-po',
  authenticate,
  checkPermission('purchase_orders.edit'),
  parseUpload,
  async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ ok: false, message: 'file is required' });
      const poNumber = (req.query.poNumber || req.body?.poNumber || '').trim();
      if (!poNumber) return res.status(400).json({ ok: false, message: 'poNumber is required' });
      const { buffer, mimetype, originalname } = req.file;
      const Key = makePoKey(poNumber, originalname, buffer);
      await s3.send(new PutObjectCommand({
        Bucket: PO_BUCKET, Key, Body: buffer,
        ContentType: mimetype || 'application/octet-stream',
        CacheControl: 'private, max-age=0, must-revalidate',
      }));
      res.status(201).json({ ok: true, key: Key, url: `/purchase/media-po/${encodeURIComponent(Key)}` });
    } catch (err) {
      console.error('po.media.upload error:', err);
      res.status(400).json({ ok: false, message: err?.message || 'Upload failed' });
    }
  }
);

// PO ATTACHMENT READ
purchaseMedia.get(
  /^\/media-po\/(.+)$/,
  authenticate,
  checkPermission('purchase_orders.view'),
  async (req, res) => {
    try {
      const Key = decodeURIComponent(req.params[0] || '');
      const obj = await s3.send(new GetObjectCommand({ Bucket: PO_BUCKET, Key }));
      if (obj.ContentType) res.setHeader('Content-Type', obj.ContentType);
      res.setHeader('Cache-Control', obj.CacheControl || 'private, max-age=0, must-revalidate');
      if (obj.ContentLength) res.setHeader('Content-Length', String(obj.ContentLength));
      if (obj.ETag) res.setHeader('ETag', obj.ETag.replace(/"/g, ''));
      if (obj.LastModified) res.setHeader('Last-Modified', obj.LastModified.toUTCString());
      obj.Body.pipe(res);
    } catch (err) {
      console.error('po.media.get error:', err);
      res.status(404).json({ ok: false, message: 'Not found' });
    }
  }
);

// GRN ATTACHMENT UPLOAD
purchaseMedia.post(
  '/media/upload-grn',
  authenticate,
  checkPermission('grn.edit'),
  parseUpload,
  async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ ok: false, message: 'file is required' });
      const grnId = (req.query.grnId || req.body?.grnId || '').trim();
      if (!grnId) return res.status(400).json({ ok: false, message: 'grnId is required' });
      const { buffer, mimetype, originalname } = req.file;
      const Key = makeGrnKey(grnId, originalname, buffer);
      await s3.send(new PutObjectCommand({
        Bucket: GRN_BUCKET, Key, Body: buffer,
        ContentType: mimetype || 'application/octet-stream',
        CacheControl: 'private, max-age=0, must-revalidate',
      }));
      res.status(201).json({ ok: true, key: Key, url: `/purchase/media-grn/${encodeURIComponent(Key)}` });
    } catch (err) {
      console.error('grn.media.upload error:', err);
      res.status(400).json({ ok: false, message: err?.message || 'Upload failed' });
    }
  }
);

// GRN ATTACHMENT READ
purchaseMedia.get(
  /^\/media-grn\/(.+)$/,
  authenticate,
  checkPermission('grn.view'),
  async (req, res) => {
    try {
      const Key = decodeURIComponent(req.params[0] || '');
      const obj = await s3.send(new GetObjectCommand({ Bucket: GRN_BUCKET, Key }));
      if (obj.ContentType) res.setHeader('Content-Type', obj.ContentType);
      res.setHeader('Cache-Control', obj.CacheControl || 'private, max-age=0, must-revalidate');
      if (obj.ContentLength) res.setHeader('Content-Length', String(obj.ContentLength));
      if (obj.ETag) res.setHeader('ETag', obj.ETag.replace(/"/g, ''));
      if (obj.LastModified) res.setHeader('Last-Modified', obj.LastModified.toUTCString());
      obj.Body.pipe(res);
    } catch (err) {
      console.error('grn.media.get error:', err);
      res.status(404).json({ ok: false, message: 'Not found' });
    }
  }
);

/* =========================
   INVENTORY (/inventory/…)
   ========================= */

// INVENTORY ATTACHMENT UPLOAD
inventoryMedia.post(
  '/media/upload',
  authenticate,
  checkPermission('inventory.attachments.edit'),
  parseUpload,
  async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ ok: false, message: 'file is required' });
      const scope = (req.query.scope || req.body?.scope || 'misc').trim();
      const refId = (req.query.refId || req.body?.refId || '').trim();
      const { buffer, mimetype, originalname } = req.file;
      const Key = makeInventoryKey(scope, refId, originalname, buffer);
      await s3.send(new PutObjectCommand({
        Bucket: INVENTORY_BUCKET, Key, Body: buffer,
        ContentType: mimetype || 'application/octet-stream',
        CacheControl: 'private, max-age=0, must-revalidate',
      }));
      res.status(201).json({ ok: true, key: Key, url: `/inventory/media/${encodeURIComponent(Key)}` });
    } catch (err) {
      console.error('inventory.media.upload error:', err);
      res.status(400).json({ ok: false, message: err?.message || 'Upload failed' });
    }
  }
);

// INVENTORY ATTACHMENT READ
inventoryMedia.get(
  /^\/media\/(.+)$/,
  authenticate,
  checkPermission('inventory.attachments.view'),
  async (req, res) => {
    try {
      const Key = decodeURIComponent(req.params[0] || '');
      const obj = await s3.send(new GetObjectCommand({ Bucket: INVENTORY_BUCKET, Key }));
      if (obj.ContentType) res.setHeader('Content-Type', obj.ContentType);
      res.setHeader('Cache-Control', obj.CacheControl || 'private, max-age=0, must-revalidate');
      if (obj.ContentLength) res.setHeader('Content-Length', String(obj.ContentLength));
      if (obj.ETag) res.setHeader('ETag', obj.ETag.replace(/"/g, ''));
      if (obj.LastModified) res.setHeader('Last-Modified', obj.LastModified.toUTCString());
      obj.Body.pipe(res);
    } catch (err) {
      console.error('inventory.media.get error:', err);
      res.status(404).json({ ok: false, message: 'Not found' });
    }
  }
);

/* =========================
   SETTINGS / COMPANY LOGO (/settings/…)
   ========================= */
// upload logo
companyMedia.post(
  '/media-logo/upload',
  authenticate,
  checkPermission('settings.company.update'),
  parseUpload,
  async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ ok: false, message: 'file is required' });
      const companyId = (req.query.companyId || req.body?.companyId || 'default').trim();
      const { buffer, mimetype, originalname } = req.file;
      const Key = makeCompanyLogoKey(companyId, originalname, buffer);
      await s3.send(new PutObjectCommand({
        Bucket: COMPANY_BUCKET, Key, Body: buffer,
        ContentType: mimetype || 'application/octet-stream',
        CacheControl: 'public, max-age=31536000, immutable',
      }));
      res.status(201).json({ ok: true, key: Key, url: `/settings/media-logo/${encodeURIComponent(Key)}` });
    } catch (err) {
      console.error('company.logo.upload error:', err);
      res.status(400).json({ ok: false, message: err?.message || 'Upload failed' });
    }
  }
);

// read logo
companyMedia.get(
  /^\/media-logo\/(.+)$/,
  authenticate,
  checkPermission('settings.company.view'),
  async (req, res) => {
    try {
      const Key = decodeURIComponent(req.params[0] || '');
      const obj = await s3.send(new GetObjectCommand({ Bucket: COMPANY_BUCKET, Key }));
      if (obj.ContentType) res.setHeader('Content-Type', obj.ContentType);
     res.setHeader('Cache-Control', obj.CacheControl || 'public, max-age=31536000, immutable');
      if (obj.ContentLength) res.setHeader('Content-Length', String(obj.ContentLength));
      if (obj.ETag) res.setHeader('ETag', obj.ETag.replace(/"/g, ''));
      if (obj.LastModified) res.setHeader('Last-Modified', obj.LastModified.toUTCString());
      obj.Body.pipe(res);
    } catch (err) {
      console.error('company.logo.get error:', err);
      res.status(404).json({ ok: false, message: 'Not found' });
    }
  }
);

/* =========================
   CUSTOMER IMAGES (/customer/…)
   ========================= */
// upload customer image (logo/photo)
customerMedia.post(
  '/media/upload',
  authenticate,
  checkPermission('customer.edit'),
  parseUpload,
  async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ ok: false, message: 'file is required' });
      const customerId = (req.query.customerId || req.body?.customerId || 'default').trim();
      const { buffer, mimetype, originalname } = req.file;
      const Key = makeCustomerImageKey(customerId, originalname, buffer);
      await s3.send(new PutObjectCommand({
        Bucket: CUSTOMER_BUCKET, Key, Body: buffer,
        ContentType: mimetype || 'application/octet-stream',
        CacheControl: 'public, max-age=31536000, immutable',
      }));
     res.status(201).json({ ok: true, key: Key, url: `/customer/media/${encodeURIComponent(Key)}` });
    } catch (err) {
      console.error('customer.media.upload error:', err);
      res.status(400).json({ ok: false, message: err?.message || 'Upload failed' });
    }
 }
);

// read customer image
customerMedia.get(
  /^\/media\/(.+)$/,
  authenticate,
  checkPermission('customer.view'),
  async (req, res) => {
    try {
      const Key = decodeURIComponent(req.params[0] || '');
      const obj = await s3.send(new GetObjectCommand({ Bucket: CUSTOMER_BUCKET, Key }));
      if (obj.ContentType) res.setHeader('Content-Type', obj.ContentType);
      res.setHeader('Cache-Control', obj.CacheControl || 'public, max-age=31536000, immutable');
      if (obj.ContentLength) res.setHeader('Content-Length', String(obj.ContentLength));
      if (obj.ETag) res.setHeader('ETag', obj.ETag.replace(/"/g, ''));
      if (obj.LastModified) res.setHeader('Last-Modified', obj.LastModified.toUTCString());
      obj.Body.pipe(res);
    } catch (err) {
      console.error('customer.media.get error:', err);
      res.status(404).json({ ok: false, message: 'Not found' });
    }
  }
);