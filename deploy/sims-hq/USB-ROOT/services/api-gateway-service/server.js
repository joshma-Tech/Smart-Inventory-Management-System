// services/api-gateway-service/server.js
import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import cookieParser from 'cookie-parser';

import authRoutes from './routes/auth.routes.js';
import userBackendRoutes from './routes/user.backend.routes.js';
import globalBackendRoutes from './routes/global.backend.routes.js';
import purchaseRoutes from './routes/purchase.backend.routes.js';
import logger from './middleware/logger.js';
import supplierBackendRoutes from './routes/supplier.backend.routes.js';

dotenv.config({ path: '/app/env/.env' });
console.log(`🔐 JWT_SECRET: ${process.env.JWT_SECRET ? '✅' : '❌ Missing'}`);
console.log(`🧭 PURCHASE_URL: ${process.env.PURCHASE_URL || '❌ Missing (will default to http://purchase-backend:3330 in route file)'}`);

const app = express();

// Allow localhost + LAN IP origins (for cookie credentials)
const LAN = process.env.HQ_LAN_HOST || '172.20.10.13';
const ORIGINS = new Set([
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://localhost:5176',
  `http://${LAN}:5173`,
  `http://${LAN}:5174`,
  `http://${LAN}:5175`,
  `http://${LAN}:5176`,
]);

app.use(cors({
  // allow no-origin (curl/same-origin) and any whitelisted origin
  origin: (origin, cb) => (!origin || ORIGINS.has(origin)) ? cb(null, true) : cb(null, false),
  origin: (origin, cb) => {
    if (!origin || ORIGINS.has(origin)) return cb(null, true);
    return cb(null, false);
  },
  credentials: true,
}));

app.use(express.json());
app.use(cookieParser());
app.use(logger);

// --- CSRF baseline: allow writes only from our own UIs ---
const ALLOWED_ORIGINS = new Set([
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5176',
  `http://${LAN}:5173`,
  `http://${LAN}:5174`,
  `http://${LAN}:5176`,
]);

app.use((req, res, next) => {
  // Only protect state-changing requests (preflights are handled by cors)
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();

  const origin = req.headers.origin || '';
  const referer = req.headers.referer || '';

  // ✅ Non-browser clients (no Origin/Referer) — allow (Postman/curl/server-to-server)
  if (!origin && !referer) return next();

  // Normalize to scheme://host:port
  const base = (origin || referer).split('/').slice(0, 3).join('/');

  if (ALLOWED_ORIGINS.has(base)) return next();

  return res.status(403).json({ error: 'Blocked by CSRF origin check' });
});
// --- end CSRF check ---

// Routes
app.use('/login', authRoutes);          // public
// Health under /purchase
app.get('/purchase/health', (_req, res) => res.json({ ok: true }));

// Routes
app.use('/login', authRoutes);
app.use('/usermanagement', userBackendRoutes);
app.use('/global', globalBackendRoutes);
// Do NOT prefix here because purchaseRoutes already includes /purchase/* paths
app.use(purchaseRoutes);

// 404 + error handlers
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
app.use((err, req, res, next) => {
  console.error('❌ Server Error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

const PORT = process.env.PORT || 40001;
app.listen(PORT, () => console.log(`🚀 API Gateway running on port ${PORT}`));
