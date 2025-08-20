// services/api-gateway-service/routes/media.routes.js
import express from 'express';
import multer from 'multer';
import crypto from 'crypto';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { verifyToken as authenticate } from '../middleware/auth.js';
import checkPermission from '../middleware/checkpermission.js';

const router = express.Router();

// S3/MinIO client from ENV (docker-compose provides these)
const s3 = new S3Client({
  endpoint: process.env.MINIO_ENDPOINT,          // e.g. http://minio:9000
  region: process.env.MINIO_REGION || 'us-east-1',
  forcePathStyle: true,                          // required for MinIO
  credentials: {
    accessKeyId: process.env.MINIO_ACCESS_KEY,
    secretAccessKey: process.env.MINIO_SECRET_KEY,
  },
});
const BUCKET = process.env.MINIO_BUCKET;

// Accept only common image types
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);

// Multer: keep file in memory (we stream to MinIO)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },       // 10MB
  fileFilter: (_req, file, cb) =>
    ALLOWED.has(file.mimetype) ? cb(null, true) : cb(new Error('Only JPG/PNG/WEBP allowed')),
});

// Build a stable content-hash key like products/2025/08/19/abc123.jpg
function makeKey(originalname, buffer) {
  const ext = (originalname?.split('.').pop() || 'bin').toLowerCase();
  const hash = crypto.createHash('sha1').update(buffer).digest('hex').slice(0, 16);
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `products/${y}/${m}/${day}/${hash}.${ext}`;
}

// POST /product/media/upload  (form field name = "file")
// Protect with JWT + permission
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

      return res.status(201).json({
        ok: true,
        key: Key,
        url: `/product/media/${encodeURIComponent(Key)}`,
      });
    } catch (err) {
      console.error('media.upload error:', err);
      const msg = /Only JPG\/PNG\/WEBP allowed/.test(err?.message)
        ? err.message
        : 'Upload failed';
      return res.status(400).json({ ok: false, message: msg });
    }
  }
);

// GET /product/media/<key> → stream from MinIO via Gateway
// If you want public reads, remove authenticate + checkPermission below.
router.get(
  /^\/media\/(.+)$/,
  authenticate,
  checkPermission('media.read'),
  async (req, res) => {
    try {
      const Key = decodeURIComponent(req.params[0] || '');
      if (!Key) return res.status(400).json({ ok: false, message: 'key is required' });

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