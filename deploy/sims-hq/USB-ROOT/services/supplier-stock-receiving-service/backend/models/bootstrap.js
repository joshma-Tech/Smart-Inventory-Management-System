// creates table if it doesn't exist
const pool = require("../config/db");

module.exports = async function bootstrap() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS received_stock (
      id BIGINT PRIMARY KEY AUTO_INCREMENT,
      purchase_order_id VARCHAR(50) NOT NULL,
      supplier_id VARCHAR(50),
      product_id VARCHAR(50),
      quantity INT,
      batch_no VARCHAR(50),
      expiry_date DATE,
      received_by VARCHAR(100),
      received_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
};
