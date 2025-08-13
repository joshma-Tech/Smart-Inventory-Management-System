import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';

import { auth as authenticate } from '../middleware/auth.js';            // ✅ correct import
import menuRoutes from '../routes/menu.routes.js';                       // ✅ up one level
import registryRoutes from '../routes/registry.routes.js';               // ✅ up one level
import settingsRoutes from '../routes/settings.routes.js';               // ✅ up one level
import config from '../config/config.js';                                // ✅ correct path

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Core middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Public health/version
app.get('/health', (req, res) => res.json({ ok: true, service: 'global-backend' }));
app.get('/version', (req, res) => res.json({ version: '1.0.0' }));

app.use(authenticate);
app.use(menuRoutes);
app.use(registryRoutes);
app.use(settingsRoutes);

// 404
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

// Error handler
app.use((err, req, res, next) => {
  console.error('❌ Global-backend error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

const PORT = Number(config.PORT) || 33031;
app.listen(PORT, () => {
  console.log(`🌐 Global backend running on :${PORT}`);
});