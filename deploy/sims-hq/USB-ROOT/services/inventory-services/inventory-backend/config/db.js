const mysql = require('mysql2/promise');
const dotenv = require('dotenv');

// Load .env from mounted Docker volume
dotenv.config({ path: '/app/env/.env' });

const pool = mysql.createPool({
  host: process.env.INVENTORY_DB_HOST || 'inventory-mysql',
  port: Number(process.env.INVENTORY_DB_PORT) || 3306,
  user: process.env.INVENTORY_DB_USER || 'admin',
  password: process.env.INVENTORY_DB_PASS || 'inventoryservice^9959',
  database: process.env.INVENTORY_DB_NAME || 'sims_inventory_service',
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
    console.log('✅ Inventory MySQL connected successfully');
  } catch (err) {
    console.error('❌ Inventory MySQL connection failed:', err.message);
    process.exit(1);
  }
})();

module.exports = pool;