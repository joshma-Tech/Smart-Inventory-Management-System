// server.js (purchase-backend)
require('dotenv').config({ path: '/app/env/.env' }); // Load environment variables
require('./config/db'); // Connect to DB

const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PURCHASE_PORT || 3330;

// Middleware
app.use(cors());
app.use(express.json());

// Root route
app.get('/', (req, res) => {
  res.send('✅ Purchase Order Service is running');
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Purchase Order Service running on port ${PORT}`);
});
