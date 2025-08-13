import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import cookieParser from 'cookie-parser';

import authRoutes from './routes/auth.routes.js';
import userBackendRoutes from './routes/user.backend.routes.js';
import globalBackendRoutes from './routes/global.backend.routes.js';
import logger from './middleware/logger.js';

dotenv.config({ path: '/app/env/.env' });
console.log(`🔐 JWT_SECRET loaded: ${process.env.JWT_SECRET ? '✅' : '❌ Missing!'}`);

const app = express();

// Allow localhost + LAN IP origins (for cookie credentials)
const LAN = process.env.HQ_LAN_HOST || '172.20.10.13'; // set your LAN IP if you want
const ORIGINS = new Set([
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5176',
  `http://${LAN}:5173`,
  `http://${LAN}:5174`,
  `http://${LAN}:5176`,
]);

app.use(cors({
  origin: (origin, cb) => {
    // allow no-origin (curl, same-origin) and any whitelisted origin
    if (!origin || ORIGINS.has(origin)) return cb(null, true);
    return cb(null, false);
  },
  credentials: true,
}));

app.use(express.json());
app.use(cookieParser());
app.use(logger);

app.use('/login', authRoutes);          // public
app.use('/usermanagement', userBackendRoutes);
app.use('/global', globalBackendRoutes);

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
app.use((err, req, res, next) => {
  console.error('❌ Server Error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

const PORT = process.env.PORT || 40001;
app.listen(PORT, () => console.log(`🚀 API Gateway running on port ${PORT}`));