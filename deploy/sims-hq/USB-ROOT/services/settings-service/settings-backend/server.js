// services/settings-service/settings-backend/server.js
require('dotenv').config({ path: '/app/env/.env' });
const express = require('express');
const cors = require('cors');
const { sequelize } = require('./models');

const companyRoutes = require('./routes/company.routes');

const app = express();
app.use(cors());
app.use(express.json());

// health
app.get('/health', (_req, res) => res.json({ ok: true }));

// routes
app.use('/settings/companies', companyRoutes);

// 404 + errors
app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, _req, res, _next) => {
  console.error('Server error:', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

const PORT = Number(process.env.SETTINGS_PORT) || 3221;

(async () => {
  try {
    await sequelize.authenticate();
    app.listen(PORT, () => console.log(`✅ settings-backend listening on :${PORT}`));
  } catch (err) {
    console.error('DB connect failed:', err);
    process.exit(1);
  }
})();