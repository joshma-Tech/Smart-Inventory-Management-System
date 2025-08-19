require('dotenv').config({ path: '/app/env/.env' });
const express = require('express');
const cors = require('cors');

// init DB pool (pings on startup)
require('./config/db'); // just run it

const router = require('./routes');    // routes/index.js exports the router

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get('/', (_req, res) => res.send('✅ Product Service is running'));
app.use('/', router);

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
app.use((err, _req, res, _next) => {
  console.error('❌ Server Error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

app.listen(PORT, () => console.log(`🚀 Product Service running on port ${PORT}`));