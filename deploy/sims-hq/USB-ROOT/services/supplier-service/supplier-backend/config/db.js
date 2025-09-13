// config/db.js
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
dotenv.config({ path: '/app/env/.env' });

const pool = mysql.createPool({
  host: process.env.SUPPLIER_DB_HOST,
  port: process.env.SUPPLIER_DB_PORT || 3306,
  user: process.env.SUPPLIER_DB_USER,
  password: process.env.SUPPLIER_DB_PASS,
  database: process.env.SUPPLIER_DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Warm-up probe (retry but DO NOT exit the process)
(async () => {
  for (let i = 1; i <= 30; i++) {
    try {
      const conn = await pool.getConnection();
      console.log('✅ Supplier MySQL connected');
      conn.release();
      return;
    } catch (err) {
      console.log(`⏳ DB not ready (try ${i}/30): ${err.message}`);
      await new Promise(r => setTimeout(r, 1000));
    }
  }
  console.log('⚠️ DB still not reachable after 30s — continuing; app will try on demand.');
})();

module.exports = pool;