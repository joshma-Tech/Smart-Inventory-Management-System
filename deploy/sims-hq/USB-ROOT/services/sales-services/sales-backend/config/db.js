const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

// Load .env from mounted Docker volume
dotenv.config({ path: '/app/env/.env' });

const pool = mysql.createPool({
  host: process.env.SALES_DB_HOST || 'sales-mysql',
  port: Number(process.env.SALES_DB_PORT) || 3306,
  user: process.env.SALES_DB_USER || 'admin',
  password: process.env.SALES_DB_PASS || 'salesservice^9959',
  database: process.env.SALES_DB_NAME || 'sims_sales_service',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Test on boot
(async () => {
  try {
    const conn = await pool.getConnection();
    await conn.query('SELECT 1');
    conn.release();
    console.log('✅ Sales MySQL connected successfully');
  } catch (err) {
    console.error('❌ Sales MySQL connection failed:', err.message);
    process.exit(1);
  }
})();

module.exports = pool;