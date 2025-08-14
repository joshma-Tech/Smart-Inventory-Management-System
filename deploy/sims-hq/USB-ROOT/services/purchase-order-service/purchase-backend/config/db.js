const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

// Load .env from mounted Docker volume
dotenv.config({ path: '/app/env/.env' });

// Create MySQL connection pool
const pool = mysql.createPool({
  host: process.env.PURCHASE_DB_HOST || 'purchase-mysql',
  port: Number(process.env.PURCHASE_DB_PORT) || 3306,
  user: process.env.PURCHASE_DB_USER || 'admin',
  password: process.env.PURCHASE_DB_PASS,
  database: process.env.PURCHASE_DB_NAME || 'sims_purchase_order_service',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Test DB connection on startup (no schema creation)
(async () => {
  try {
    const conn = await pool.getConnection();
    await conn.query('SELECT 1');
    conn.release();
    console.log('✅ Purchase MySQL connected successfully');
  } catch (err) {
    console.error('❌ Purchase MySQL connection failed:', err.message);
    process.exit(1);
  }
})();

module.exports = pool;
