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
import productBackendRoutes from './routes/product.backend.routes.js';
import inventoryBackendRoutes from './routes/inventory.backend.routes.js';
import settingsBackendRoutes from './routes/settings.backend.routes.js';
import customerBackendRoutes from './routes/customer.backend.routes.js';
import salesBackendRoutes from './routes/sales.backend.routes.js';

import { productMedia, purchaseMedia, inventoryMedia, companyMedia, customerMedia } from './routes/media.routes.js';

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
  'http://localhost:5177',
  'http://localhost:5178',
  'http://localhost:5179', 
  'http://localhost:5180',
  'http://localhost:5181',
  'http://localhost:5182',
  'http://localhost:5183',            

  `http://${LAN}:5173`,
  `http://${LAN}:5174`,
  `http://${LAN}:5175`,
  `http://${LAN}:5176`,
  `http://${LAN}:5177`,
  `http://${LAN}:5178`,
  `http://${LAN}:5179`, 
  `http://${LAN}:5180`,
  `http://${LAN}:5181`,
  `http://${LAN}:5182`,
  `http://${LAN}:5183`, 
]);

app.use(cors({
  // allow no-origin (curl/same-origin) and any whitelisted origin
  
  origin: (origin, cb) => {
    if (!origin || ORIGINS.has(origin)) return cb(null, true);
    return cb(null, false);
  },
  credentials: true,
}));

app.use(express.json());
app.use(cookieParser());
app.use(logger);



// Routes
app.use('/login', authRoutes);
app.use('/usermanagement', userBackendRoutes);
app.use('/global', globalBackendRoutes);
app.use('/supplier', supplierBackendRoutes);
app.use('/product', productBackendRoutes);
app.use('/purchase', purchaseRoutes);
app.use('/inventory', inventoryBackendRoutes);
app.use('/settings', settingsBackendRoutes);
app.use('/customer', customerBackendRoutes);
app.use('/sales', salesBackendRoutes); 

//media routes
app.use('/product',  productMedia);
app.use('/purchase', purchaseMedia);
app.use('/inventory', inventoryMedia);
app.use('/settings', companyMedia);
app.use('/customer', customerMedia);

// 404 + error handlers
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
app.use((err, req, res, next) => {
  console.error('❌ Server Error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

const PORT = process.env.PORT || 40001;
app.listen(PORT, () => console.log(`🚀 API Gateway running on port ${PORT}`));
