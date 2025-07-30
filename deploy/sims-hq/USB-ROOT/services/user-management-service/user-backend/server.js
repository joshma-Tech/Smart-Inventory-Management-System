require('./config/db'); // Initialize DB connection first

const express = require('express');
const app = express();

const PORT = process.env.USER_PORT || 3200;

app.get('/', (req, res) => {
  res.send('✅ User Management Service is running');
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});