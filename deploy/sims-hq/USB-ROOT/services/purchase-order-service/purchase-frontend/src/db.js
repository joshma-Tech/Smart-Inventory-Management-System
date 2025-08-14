const mysql = require("mysql2/promise");

const DB_HOST = process.env.DB_HOST || "purchase-mysql";
const DB_USER = process.env.DB_USER || "admin";
const DB_PASS = process.env.DB_PASS || "purchaseorderservice^9959";
const DB_NAME = process.env.DB_NAME || "sims_purchase_order_service";

const pool = mysql.createPool({
  host: DB_HOST,
  user: DB_USER,
  password: DB_PASS,
  database: DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
});

async function ensureSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS purchase_orders (
      id BIGINT PRIMARY KEY AUTO_INCREMENT,
      po_number VARCHAR(32) UNIQUE NOT NULL,
      supplier_name VARCHAR(128) NOT NULL,
      contact_email VARCHAR(128),
      status ENUM('Pending','Approved','Rejected','Received') DEFAULT 'Pending',
      total DECIMAL(12,2) NOT NULL,
      currency CHAR(3) DEFAULT 'NZD',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      expected_date DATE,
      submitted_by VARCHAR(128)
    );
  `);
}

module.exports = { pool, ensureSchema };
