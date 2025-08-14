// services/supplier-stock-receiving-service/backend/config/db.js
import mysql from "mysql2/promise";

export const pool = mysql.createPool({
  host: process.env.DB_HOST || "receiving-mysql",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "admin",
  password: process.env.DB_PASSWORD || "receivingservice^0279003311",
  database: process.env.DB_NAME || "sims_receiving_service",
  waitForConnections: true,
  connectionLimit: 10,
  maxIdle: 10,
  idleTimeout: 60000,
  enableKeepAlive: true,
});

// Automatically create table if not exists
async function initializeTables() {
  try {
    const connection = await pool.getConnection();

    await connection.execute(`
      CREATE TABLE IF NOT EXISTS received_stock (
        id INT AUTO_INCREMENT PRIMARY KEY,
        purchase_order_id VARCHAR(100) NOT NULL,
        supplier_name VARCHAR(255) NOT NULL,
        receiving_date DATE NOT NULL,
        received_by INT NOT NULL,
        notes TEXT,
        product_name VARCHAR(255) NOT NULL,
        batch_no VARCHAR(100) NOT NULL,
        expiry_date DATE,
        quantity INT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log("✅ Table 'received_stock' is ready.");
    connection.release();
  } catch (err) {
    console.error("❌ Error creating table:", err);
  }
}

initializeTables();

// Export pool
export default pool;