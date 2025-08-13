// controllers/purchaseController.js
const db = require("../models");

const PurchaseOrder =
  db.PurchaseOrder || db.purchaseorder || db.purchase_order || db.purchaseOrder;

if (!PurchaseOrder) {
  console.error("[purchaseController] PurchaseOrder model not found. Models:", Object.keys(db));
}

/**
 * POST /purchase/mock/seed
 * Insert a few mock rows into the DB (idempotent: only seeds if table is empty)
 */
async function seedMock(req, res) {
  try {
    const existing = await PurchaseOrder.count();
    if (existing === 0) {
      await PurchaseOrder.bulkCreate([
        {
          supplier_id: 1,
          status: "Pending",
          delivery_date: new Date("2025-08-15"),
          notes: "First mock PO",
        },
        {
          supplier_id: 2,
          status: "Approved",
          delivery_date: new Date("2025-08-20"),
          notes: "Second mock PO",
        },
        {
          supplier_id: 3,
          status: "Received",
          delivery_date: new Date("2025-08-18"),
          notes: "Third mock PO",
        },
      ]);
    }
    const count = await PurchaseOrder.count();
    res.json({ ok: true, count });
  } catch (err) {
    console.error("seedMock error:", err);
    res.status(500).json({ error: "Failed to seed mock data" });
  }
}

/**
 * GET /purchase/orders
 * Return rows in a frontend-friendly shape
 */
async function listOrders(req, res) {
  try {
    const rows = await PurchaseOrder.findAll({
      order: [["createdAt", "DESC"]],
      raw: true,
    });

    const out = rows.map((r) => ({
      id: r.id,                   // auto id from Sequelize
      supplierId: r.supplier_id,  // numeric supplier id for now
      status: r.status,
      deliveryDate: r.delivery_date,
      notes: r.notes,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));

    res.json(out);
  } catch (err) {
    console.error("listOrders error:", err);
    res.status(500).json({ error: "Failed to fetch orders" });
  }
}

/**
 * POST /purchase/orders
 * Create a new purchase order (basic create for now)
 */
async function createOrder(req, res) {
  try {
    const { supplier_id, status, delivery_date, notes } = req.body || {};
    if (!supplier_id) return res.status(400).json({ error: "supplier_id is required" });

    const po = await PurchaseOrder.create({
      supplier_id,
      status: status || "Pending",
      delivery_date: delivery_date ? new Date(delivery_date) : null,
      notes: notes || null,
    });

    res.status(201).json({ id: po.id });
  } catch (err) {
    console.error("createOrder error:", err);
    res.status(500).json({ error: "Failed to create order" });
  }
}

module.exports = { seedMock, listOrders, createOrder };
