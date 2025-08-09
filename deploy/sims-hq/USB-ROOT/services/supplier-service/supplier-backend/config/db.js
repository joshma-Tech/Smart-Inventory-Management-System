// config/db.js

const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

// Load environment variables from Docker volume
dotenv.config({ path: '/app/env/.env' });

// Create a MySQL connection pool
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

// Test connection on startup
(async () => {
  try {
    const conn = await pool.getConnection();
    console.log('✅ Supplier MySQL connected successfully ✅');

    // Optional: auto-create table (for quick testing only)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS suppliers (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100),
        email VARCHAR(100)
      );
    `);

    conn.release();
  } catch (err) {
    console.error('❌ Supplier DB connection failed:', err.message);
    process.exit(1);
  }
})();

module.exports = pool;