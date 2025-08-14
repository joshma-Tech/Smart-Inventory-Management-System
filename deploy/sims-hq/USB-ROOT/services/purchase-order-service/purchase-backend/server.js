// server.js (purchase-backend)
require("dotenv").config({ path: "/app/env/.env" }); // keep your env loading

const express = require("express");
const cors = require("cors");
const db = require("./models");                // Sequelize models (index.js)
const purchaseRoutes = require("./routes/purchase");

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

// health
app.get("/health", (_req, res) => res.send("OK"));
// purchase routes
app.use("/purchase", purchaseRoutes);

const PORT = process.env.PORT || process.env.PURCHASE_PORT || 3330;

async function start() {
  try {
    await db.sequelize.authenticate();
    // For dev: auto-create tables if missing. If you use migrations only, remove this.
    await db.sequelize.sync();
    app.listen(PORT, () => console.log(`purchase-backend listening on ${PORT}`));
  } catch (err) {
    console.error("Failed to start server:", err);
    process.exit(1);
  }
}
start();
