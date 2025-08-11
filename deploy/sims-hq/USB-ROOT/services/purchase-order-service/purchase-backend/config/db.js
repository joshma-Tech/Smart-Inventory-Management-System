const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

// Load .env from mounted Docker volume
dotenv.config({ path: '/app/env/.env' });

// Create MySQL connection pool
const pool = mysql.createPool({
  host: process.env.PURCHASE_DB_HOST,
  port: process.env.PURCHASE_DB_PORT,
  user: process.env.PURCHASE_DB_USER,
  password: process.env.PURCHASE_DB_PASS,
  database: process.env.PURCHASE_DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Test DB connection on startup
(async () => {
  try {
    const conn = await pool.getConnection();
    console.log('✅ Purchase MySQL connected successfully ✅');

    // Optional: Create purchase_orders table if needed
    await conn.query(`
      CREATE TABLE IF NOT EXISTS purchase_orders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        supplier_id INT,
        status VARCHAR(50),
        delivery_date DATE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    conn.release();
  } catch (err) {
    console.error('❌ Purchase MySQL connection failed:', err.message);
    process.exit(1);
  }
})();

module.exports = pool;
