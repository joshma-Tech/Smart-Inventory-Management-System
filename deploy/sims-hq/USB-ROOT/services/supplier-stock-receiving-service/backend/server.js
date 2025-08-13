import express from "express";
import cors from "cors";
import pool from "./config/db.js";                // uses env vars
import receivingRoutes from "./routes/receiving.routes.js";
import { errorHandler } from "./middlewares/errorHandler.js";

const app = express();

app.use(cors({ origin: "*" }));
app.use(express.json());

// --- health ---
app.get("/health", (_req, res) => res.status(200).send("ok"));

// --- list recent receipts (used by History page) ---
app.get("/api/receipts", async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id,
              purchase_order_id AS po,
              supplier_id       AS supplier,
              product_id        AS product,
              batch_no          AS batch,
              expiry_date       AS expiry,
              quantity          AS qty,
              received_date     AS date
       FROM received_stock
       ORDER BY received_date DESC`
    );
    res.json({ data: rows, total: rows.length });
  } catch (err) {
    next(err);
  }
});

// --- main API (POST /api/receive-stock, etc.) ---
app.use("/api", receivingRoutes);

// --- central error handler ---
app.use(errorHandler);

const PORT = process.env.PORT || 3500;
// bind to 0.0.0.0 so Docker can publish the port
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Receiving API on :${PORT}`);
});
