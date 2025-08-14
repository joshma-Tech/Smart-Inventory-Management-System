// CommonJS controller for purchase-backend (Sequelize)
const db = require("../models");

const PurchaseOrder =
  db.PurchaseOrder || db.purchaseorder || db.purchase_order || db.purchaseOrder;

if (!PurchaseOrder) {
  console.error("[purchaseController] PurchaseOrder model not found. Models:", Object.keys(db));
}

// --- Handlers ---

function ping(_req, res) {
  res.json({ ok: true, service: "purchase-backend" });
}

async function seedMock(_req, res) {
  try {
    const existing = await PurchaseOrder.count();
    if (existing === 0) {
      await PurchaseOrder.bulkCreate([
        { supplier_id: 1, status: "Pending",  delivery_date: new Date("2025-08-15"), notes: "First mock PO" },
        { supplier_id: 2, status: "Approved", delivery_date: new Date("2025-08-20"), notes: "Second mock PO" },
        { supplier_id: 3, status: "Received", delivery_date: new Date("2025-08-18"), notes: "Third mock PO"  },
      ]);
    }
    const count = await PurchaseOrder.count();
    res.json({ ok: true, count });
  } catch (err) {
    console.error("seedMock error:", err);
    res.status(500).json({ error: "Failed to seed mock data" });
  }
}

async function listOrders(_req, res) {
  try {
    const rows = await PurchaseOrder.findAll({ order: [["createdAt", "DESC"]], raw: true });
    const out = rows.map(r => ({
      id: r.id,
      supplierId: r.supplier_id,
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

async function getOrder(req, res) {
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, { raw: true });
    if (!po) return res.status(404).json({ error: "Not found" });
    res.json({
      id: po.id,
      supplierId: po.supplier_id,
      status: po.status,
      deliveryDate: po.delivery_date,
      notes: po.notes,
      createdAt: po.createdAt,
      updatedAt: po.updatedAt,
    });
  } catch (err) {
    console.error("getOrder error:", err);
    res.status(500).json({ error: "Failed to fetch order" });
  }
}

async function createOrder(req, res) {
  try {
    const { supplier_id, status, delivery_date, notes } = req.body || {};
    if (!supplier_id) return res.status(400).json({ error: "supplier_id is required" });

    const po = await PurchaseOrder.create({
      supplier_id,
      status: status || "Pending",
      delivery_date: delivery_date ? new Date(delivery_date) : null,
      notes: notes ?? null,
    });

    res.status(201).json({ id: po.id });
  } catch (err) {
    console.error("createOrder error:", err);
    res.status(500).json({ error: "Failed to create order" });
  }
}

async function updateOrder(req, res) {
  try {
    const { supplier_id, status, delivery_date, notes } = req.body || {};
    const id = req.params.id;

    const [n] = await PurchaseOrder.update(
      {
        supplier_id,
        status,
        delivery_date: delivery_date ? new Date(delivery_date) : null,
        notes: notes ?? null,
      },
      { where: { id } }
    );

    if (n === 0) return res.status(404).json({ error: "Not found" });
    res.json({ ok: true, id });
  } catch (err) {
    console.error("updateOrder error:", err);
    res.status(500).json({ error: "Failed to update order" });
  }
}

async function patchOrder(req, res) {
  try {
    const id = req.params.id;
    const allowed = ["supplier_id", "status", "delivery_date", "notes"];
    const data = {};

    for (const k of allowed) {
      if (req.body.hasOwnProperty(k)) {
        data[k] = k === "delivery_date" && req.body[k] ? new Date(req.body[k]) : req.body[k];
      }
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }

    const [n] = await PurchaseOrder.update(data, { where: { id } });
    if (n === 0) return res.status(404).json({ error: "Not found" });
    res.json({ ok: true, id });
  } catch (err) {
    console.error("patchOrder error:", err);
    res.status(500).json({ error: "Failed to patch order" });
  }
}

async function deleteOrder(req, res) {
  try {
    const id = req.params.id;
    const n = await PurchaseOrder.destroy({ where: { id } });
    if (n === 0) return res.status(404).json({ error: "Not found" });
    res.json({ ok: true });
  } catch (err) {
    console.error("deleteOrder error:", err);
    res.status(500).json({ error: "Failed to delete order" });
  }
}

module.exports = {
  ping,
  seedMock,
  listOrders,
  getOrder,
  createOrder,
  updateOrder,
  patchOrder,
  deleteOrder,
};
