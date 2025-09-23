// services/api-gateway-service/routes/media.routes.js
import express from 'express';
import multer from 'multer';
import crypto from 'crypto';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { verifyToken as authenticate } from '../middleware/auth.js';
import checkPermission from '../middleware/checkpermission.js';

const router = express.Router();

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
const BUCKET       = process.env.MINIO_BUCKET;                        // product images
const ASSET_BUCKET = process.env.MINIO_ASSET_BUCKET || BUCKET;        // public assets
const PO_BUCKET    = process.env.MINIO_PO_BUCKET || 'po-attachments';  // PO attachments
const GRN_BUCKET   = process.env.MINIO_GRN_BUCKET || 'grn-uploads';   // GRN attachments

// broader set (fix iOS/HEIC + jpg alias)
const ALLOWED = new Set([
  'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif',
  'application/pdf'
]);

/* ---------- upload middleware (with friendly errors) ---------- */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
  fileFilter: (_req, file, cb) =>
    ALLOWED.has(file.mimetype)
      ? cb(null, true)
      : cb(new Error('Only JPG/PNG/WEBP/HEIC/PDF allowed')),
});

// Wrap to convert Multer errors into 400s instead of 500s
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

/* ---------- PUBLIC ASSET READ (no auth) ----------
   GET /product/media/public/assets/<key>
   e.g. /product/media/public/assets/product/intro/intropage.png
--------------------------------------------------- */
router.get(/^\/media\/public\/assets\/(.+)$/, async (req, res) => {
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

/* ---------- PRODUCT IMAGE UPLOAD (auth) ----------
   POST /product/media/upload  (field name: file)
--------------------------------------------------- */
router.post(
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
        Bucket: BUCKET,
        Key,
        Body: buffer,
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

/* ---------- PROTECTED READ (auth) ----------
   GET /product/media/<key>
--------------------------------------------------- */
router.get(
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

/* ---------- PO ATTACHMENT UPLOAD ----------
   POST /product/media/upload-po?poNumber=PO-123
--------------------------------------------------- */
router.post(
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
        Bucket: PO_BUCKET,
        Key,
        Body: buffer,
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

/* ---------- PO ATTACHMENT READ ----------
   GET /purchase/media-po/<key>
--------------------------------------------------- */
router.get(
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

/* ---------- GRN ATTACHMENT UPLOAD ----------
   POST /product/media/upload-grn?grnId=123
--------------------------------------------------- */
router.post(
  '/media/upload-grn',
  authenticate,
  checkPermission('grn.edit'), // or 'purchase_orders.edit'
  parseUpload,
  async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ ok: false, message: 'file is required' });
      const grnId = (req.query.grnId || req.body?.grnId || '').trim();
      if (!grnId) return res.status(400).json({ ok: false, message: 'grnId is required' });

      const { buffer, mimetype, originalname } = req.file;
      const Key = makeGrnKey(grnId, originalname, buffer);

      await s3.send(new PutObjectCommand({
        Bucket: GRN_BUCKET,
        Key,
        Body: buffer,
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

/* ---------- GRN ATTACHMENT READ ----------
   GET /purchase/media-grn/<key>
--------------------------------------------------- */
router.get(
  /^\/media-grn\/(.+)$/,
  authenticate,
  checkPermission('grn.view'), // or 'purchase_orders.view'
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

export default router;