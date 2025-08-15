// server.js (user-backend)
require('dotenv').config({ path: '/app/env/.env' });
require('./config/db');

const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.USER_PORT || 3200;

// Middleware
app.use(cors());
app.use(express.json());

// Mount routes
app.use('/api/user', require('./routes/user.routes'));
app.use('/api/designation', require('./routes/designation.routes'));
app.use('/api/permission', require('./routes/permission.routes'));

app.use('/api/department', require('./routes/department.routes'));

// ✅ Root route (fix for "Cannot GET /")
app.get('/', (req, res) => {
  res.send('✅ User Management Service is running');
});


// Start server
app.listen(PORT, () => {
  console.log(`🚀 User Management Service running on port ${PORT}`);
});