const express = require("express");
const cors = require("cors");
const pool = require("./config/db");

const app = express();
app.use(cors({ origin: "*" }));
app.use(express.json());

app.get("/health", (_, res) => res.status(200).send("ok"));

app.post("/api/receive-stock", async (req, res, next) => {
  try {
    const { purchaseOrderId, supplierId, products = [], receivedBy } = req.body;

    // insert one row per product
    const insertSQL = `
      INSERT INTO received_stock
        (purchase_order_id, supplier_id, product_id, quantity, batch_no, expiry_date, received_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      for (const p of products) {
        const params = [
          purchaseOrderId,
          supplierId || null,
          p.productId,
          Number(p.quantity || 0),
          p.batchNo || null,
          p.expiryDate || null,
          receivedBy || null,
        ];
        await conn.execute(insertSQL, params);
      }
      await conn.commit();
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }

    res.status(201).json({ ok: true, saved: products.length });
  } catch (err) {
    next(err);
  }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ ok: false, error: err.message });
});

const PORT = process.env.PORT || 3500;
app.listen(PORT, () => console.log(`Receiving API on :${PORT}`));

const bootstrap = require("./models/bootstrap");
bootstrap().catch(err => {
  console.error("DB bootstrap failed:", err);
  process.exit(1);
});

