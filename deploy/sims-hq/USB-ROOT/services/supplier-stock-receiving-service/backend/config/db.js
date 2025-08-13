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

// provide BOTH named and default exports
export default pool;
