// server.js
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
dotenv.config({ path: '/app/env/.env' });

const app = express();
app.use(cors());
app.use(express.json());

// health
app.get('/health', (_, res) => res.json({ ok: true }));

// mount suppliers API (Sequelize-based)
app.use('/suppliers', require('./routes/supplier'));

// mount suppliers API (already done)
// app.use('/suppliers', require('./routes/supplier'));

// mount purchase orders API
app.use('/purchase-orders', require('./routes/purchaseOrders'));

const PORT = process.env.SUPPLIER_PORT || 3220;
app.listen(PORT, () => console.log(`supplier-backend running on :${PORT}`));