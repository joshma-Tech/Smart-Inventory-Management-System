// server.js
require('dotenv').config({ path: '/app/env/.env' });
const express = require('express');
const { sequelize } = require('./models');
const routes = require('./routes'); // picks routes/index.js

const app = express();

// minimal body parsing; no extra middleware
app.use(express.json());

// health check
app.get('/health', (_req, res) => res.json({ ok: true }));

// mount all purchase routes under /purchase
app.use('/purchase', routes);

// 404 + error handlers
app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, _req, res, _next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

const PORT = process.env.PURCHASE_PORT || process.env.PORT || 3330;

(async () => {
  try {
    await sequelize.authenticate();
    app.listen(PORT, () => console.log(`✅ purchase-backend listening on ${PORT}`));
  } catch (err) {
    console.error('DB connect failed:', err);
    process.exit(1);
  }
})();