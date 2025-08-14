// services/product-service/src/db.js (ESM)
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config({ path: '/app/env/.env' });

const pool = mysql.createPool({
  host: process.env.PRODUCT_DB_HOST,
  port: Number(process.env.PRODUCT_DB_PORT) || 3306,
  user: process.env.PRODUCT_DB_USER,
  password: process.env.PRODUCT_DB_PASS,
  database: process.env.PRODUCT_DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  namedPlaceholders: true,
  decimalNumbers: true,
});

(async () => {
  try {
    const conn = await pool.getConnection();
    await conn.query('SELECT 1');
    conn.release();
    console.log(
      `✅ MySQL connected: ${process.env.PRODUCT_DB_HOST}:${process.env.PRODUCT_DB_PORT} / ${process.env.PRODUCT_DB_NAME}`
    );
  } catch (err) {
    console.error('❌ MySQL connection failed:', err.message);
    process.exit(1);
  }
})();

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

export default pool;
