// server.js
require('dotenv').config({ path: '/app/env/.env' });
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { sequelize } = require('./models');

// routes
const salesRoutes = require('./routes/sales.routes');

const app = express();
app.use(cors({ origin: '*', credentials: false }));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

// health
app.get('/health', (_req, res) => res.json({ ok: true }));

// mount: API gateway will call /sales → this service
app.use('/sales', salesRoutes);

// 404 + errors
app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, _req, res, _next) => {
  console.error('Server error:', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

const PORT = process.env.SALES_PORT || process.env.PORT || 3350;

(async () => {
  try {
    await sequelize.authenticate();
    app.listen(PORT, () => console.log(`✅ sales-backend listening on ${PORT}`));
  } catch (err) {
    console.error('DB connect failed:', err);
    process.exit(1);
  }
})();