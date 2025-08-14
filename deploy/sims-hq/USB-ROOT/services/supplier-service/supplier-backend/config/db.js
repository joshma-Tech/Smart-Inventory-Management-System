const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
dotenv.config({ path: '/app/env/.env' });

const pool = mysql.createPool({
  host: process.env.SUPPLIER_DB_HOST,
  port: process.env.SUPPLIER_DB_PORT,
  user: process.env.SUPPLIER_DB_USER,
  password: process.env.SUPPLIER_DB_PASS,
  database: process.env.SUPPLIER_DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

(async () => {
  try {
    const conn = await pool.getConnection();
    console.log('✅ Supplier MySQL connected');
    conn.release();
  } catch (err) {
    console.error('❌ DB connection failed:', err.message);
    process.exit(1);
  }
})();

module.exports = pool;