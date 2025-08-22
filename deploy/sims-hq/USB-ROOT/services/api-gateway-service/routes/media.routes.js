// services/api-gateway-service/routes/media.routes.js
import express from 'express';
import multer from 'multer';
import crypto from 'crypto';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { verifyToken as authenticate } from '../middleware/auth.js';
import checkPermission from '../middleware/checkpermission.js';

const router = express.Router();

// S3/MinIO client from ENV
const s3 = new S3Client({
  endpoint: process.env.MINIO_ENDPOINT,          // e.g. http://minio:9000
  region: process.env.MINIO_REGION || 'us-east-1',
  forcePathStyle: true,                          // required for MinIO
  credentials: {
    accessKeyId: process.env.MINIO_ACCESS_KEY,
    secretAccessKey: process.env.MINIO_SECRET_KEY,
  },
});

const BUCKET = process.env.MINIO_BUCKET;                        // uploads (e.g. product-images)
const ASSET_BUCKET = process.env.MINIO_ASSET_BUCKET || BUCKET;  // public assets (e.g. product-assets)

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    ALLOWED.has(file.mimetype) ? cb(null, true) : cb(new Error('Only JPG/PNG/WEBP allowed')),
});

function makeKey(originalname, buffer) {
  const ext = (originalname?.split('.').pop() || 'bin').toLowerCase();
  const hash = crypto.createHash('sha1').update(buffer).digest('hex').slice(0, 16);
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `products/${y}/${m}/${day}/${hash}.${ext}`;
}

/* ========== PUBLIC ASSET READ (no auth) ==========
   GET /product/media/public/assets/<key>
   ex: /product/media/public/assets/product/intro/intropage.png
*/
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

/* ========== UPLOAD (auth) ========== */
router.post(
  '/media/upload',
  authenticate,
  checkPermission('media.upload'),
  upload.single('file'),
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
      const msg = /Only JPG\/PNG\/WEBP allowed/.test(err?.message) ? err.message : 'Upload failed';
      res.status(400).json({ ok: false, message: msg });
    }
  }
);

/* ========== PROTECTED READ (auth) ==========
   GET /product/media/<key>  (from uploads bucket)
*/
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

export default router;