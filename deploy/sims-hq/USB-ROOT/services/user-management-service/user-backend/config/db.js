const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

// Load .env from mounted Docker volume
dotenv.config({ path: '/app/env/.env' });

// Create MySQL connection pool
const pool = mysql.createPool({
  host: process.env.USER_DB_HOST,
  port: process.env.USER_DB_PORT,
  user: process.env.USER_DB_USER,
  password: process.env.USER_DB_PASS,
  database: process.env.USER_DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Test DB connection on startup
(async () => {
  try {
    const conn = await pool.getConnection();
    console.log('✅ MySQL connected successfully ✅');

    // Optional: create table if needed
    await conn.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100),
        email VARCHAR(100)
      );
    `);

    conn.release();
  } catch (err) {
    console.error('❌ MySQL connection failed:', err.message);
    process.exit(1); // Stop app if DB fails
  }
})();

module.exports = pool;