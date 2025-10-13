// services/settings-service/settings-backend/config/db.js
const mysql = require('mysql2/promise');
require('dotenv').config({ path: '/app/env/.env' });

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// warm-up (non-fatal)
(async () => {
  for (let i = 1; i <= 30; i++) {
    try {
      const c = await pool.getConnection();
      console.log('✅ Settings MySQL connected');
      c.release();
      break;
    } catch (e) {
      console.log(`⏳ DB not ready (try ${i}/30): ${e.message}`);
      await new Promise(r => setTimeout(r, 1000));
    }
  }
})();

module.exports = pool;