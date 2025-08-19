// services/product-service/config/db.js
const mysql = require('mysql2/promise');
require('dotenv').config({ path: '/app/env/.env' });

// allow either PRODUCT_DB_* or USER_DB_* (your env shows USER_DB_*)
const env = (a, b) => process.env[a] ?? process.env[b];

const pool = mysql.createPool({
  host: env('PRODUCT_DB_HOST', 'USER_DB_HOST') || 'product-mysql',
  port: Number(env('PRODUCT_DB_PORT', 'USER_DB_PORT')) || 3306,
  user: env('PRODUCT_DB_USER', 'USER_DB_USER'),
  password: env('PRODUCT_DB_PASS', 'USER_DB_PASS'),
  database: env('PRODUCT_DB_NAME', 'USER_DB_NAME'),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  namedPlaceholders: true,
  decimalNumbers: true,
});

// startup ping
if (process.env.NODE_ENV !== 'test') {
  (async () => {
    try {
      const conn = await pool.getConnection();
      await conn.query('SELECT 1');
      conn.release();
      console.log(`✅ MySQL connected: ${
        env('PRODUCT_DB_HOST','USER_DB_HOST')
      }:${
        env('PRODUCT_DB_PORT','USER_DB_PORT') || 3306
      } / ${env('PRODUCT_DB_NAME','USER_DB_NAME')}`);
    } catch (err) {
      console.error('❌ MySQL connection failed:', err.message);
      process.exit(1);
    }
  })();
}

// graceful shutdown
const closePool = async () => {
  try {
    await pool.end();
    console.log('🛑 MySQL pool closed');
    process.exit(0);
  } catch (err) {
    console.error('⚠️ Error closing MySQL pool:', err.message);
    process.exit(1);
  }
};
process.on('SIGINT', closePool);
process.on('SIGTERM', closePool);

module.exports = pool;