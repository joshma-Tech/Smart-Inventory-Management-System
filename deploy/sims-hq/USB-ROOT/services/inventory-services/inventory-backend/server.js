// services/inventory-services/inventory-backend/server.js
require('dotenv').config({ path: '/app/env/.env' });
const express = require('express');
const { sequelize } = require('./models');

const locationRoutes = require('./routes/settings/location.routes');
const putawayRoutes  = require('./routes/putaway.routes');
const inventoryManagementRoutes = require('./routes/inventory-management.routes');
const inventoryStatusChangeRoutes = require('./routes/inventory-status-change.routes');
const manualAddRoutes = require('./routes/inventory-manual-add.routes');
const invRemoveDamagedRoutes = require('./routes/Inventory-remove-damaged.route');
const inventoryRulesRoutes = require('./routes/inventory-rules.routes');
const inventoryLedgerRoutes = require('./routes/inventory-ledger.routes');
const productInsightsRoutes = require('./routes/product-insights.routes');

const app = express();
app.use(express.json());

// health
app.get('/health', (_req, res) => res.json({ ok: true }));

// routes
app.use('/inventory/location', locationRoutes);
app.use('/inventory/putaway', putawayRoutes);
app.use('/inventory/management', inventoryManagementRoutes); 
app.use('/inventory/status-change', inventoryStatusChangeRoutes);
app.use('/inventory/manual-add', manualAddRoutes);
app.use('/inventory/remove-damaged', invRemoveDamagedRoutes);
app.use('/inventory/rules', inventoryRulesRoutes);
app.use('/inventory/ledger', inventoryLedgerRoutes);
app.use('/inventory/insights', productInsightsRoutes);

// 404 + errors
app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, _req, res, _next) => {
  console.error('Server error:', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

const PORT = process.env.INVENTORY_PORT || process.env.PORT || 3340;

(async () => {
  try {
    await sequelize.authenticate();
    app.listen(PORT, () => console.log(`✅ inventory-backend listening on ${PORT}`));
  } catch (err) {
    console.error('DB connect failed:', err);
    process.exit(1);
  }
})();