// server.js
require('dotenv').config({ path: '/app/env/.env' });
const express = require('express');
const { sequelize } = require('./models');

// mount THIS router under /purchase (gateway hits /purchase → this service)
const grnRoutes = require('./routes/grn_routes')
const purchaseOrderRoutes = require('./routes/purchase_order_routes');

const app = express();
app.use(express.json());

// health
app.get('/health', (_req, res) => res.json({ ok: true }));

// routes
app.use('/grn', grnRoutes);
app.use('/purchase', purchaseOrderRoutes);
// 404 + errors
app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, _req, res, _next) => {
  console.error('Server error:', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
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