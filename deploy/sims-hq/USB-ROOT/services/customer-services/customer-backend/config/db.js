// services/customer-services/customer-backend/config/db.js
const mysql = require('mysql2/promise');
require('dotenv').config({ path: '/app/env/.env' });

const pool = mysql.createPool({
  host: process.env.CUSTOMER_DB_HOST,
  port: process.env.CUSTOMER_DB_PORT || 3306,
  user: process.env.CUSTOMER_DB_USER,
  password: process.env.CUSTOMER_DB_PASS,
  database: process.env.CUSTOMER_DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// warm-up (non-fatal)
(async () => {
  for (let i = 1; i <= 30; i++) {
    try {
      const c = await pool.getConnection();
      console.log('✅ Customer MySQL connected');
      c.release();
      break;
    } catch (e) {
      console.log(`⏳ DB not ready (try ${i}/30): ${e.message}`);
      await new Promise(r => setTimeout(r, 1000));
    }
  }
})();

module.exports = pool;