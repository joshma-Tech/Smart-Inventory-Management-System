// server.js

import express from "express";
import cors from "cors";
import pool from "./config/db.js"; // uses env vars
import receivingRoutes from "./routes/receiving.routes.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { bootstrap } from "./models/bootstrap.js"; // ✅ ES module import

const app = express();

app.use(cors({ origin: "*" }));
app.use(express.json());

// --- health ---
app.get("/health", (_req, res) => res.status(200).send("ok"));

// --- list recent receipts (used by History page) ---
app.get("/api/receipts", async (_req, res, next) => {
  try {
    const [rows] = await pool.query(`
      SELECT id,
             purchase_order_id,
             supplier_id,
             product_id,
             batch_no,
             expiry_date,
             quantity,
             received_date
      FROM received_stock
      ORDER BY received_date DESC
    `);
    res.json({ data: rows, total: rows.length });
  } catch (err) {
    next(err);
  }
});

// ✅ Create table if needed (top-level await is allowed in ES modules)
await bootstrap();

// --- main API (POST /api/receive-stock, etc.) ---
app.use("/api", receivingRoutes);

// --- central error handler ---
app.use(errorHandler);

const PORT = process.env.PORT || 3500;
// bind to 0.0.0.0 so Docker can publish the port
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Receiving API on :${PORT}`);
});