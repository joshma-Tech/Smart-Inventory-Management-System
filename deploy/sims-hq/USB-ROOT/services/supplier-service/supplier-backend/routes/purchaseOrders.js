// routes/purchaseOrders.js
const router = require("express").Router();
const { PurchaseOrder, Supplier } = require("../models");

// Create
router.post("/", async (req, res) => {
  try {
    const po = await PurchaseOrder.create(req.body);
    res.status(201).json(po);
  } catch (e) {
    console.error("Create PO failed:", e);
    res.status(400).json({ error: e.message });
  }
});

// List (filters + simple pagination)
router.get("/", async (req, res) => {
  try {
    const { supplier_id, status, page = 1, limit = 20 } = req.query;
    const where = {};
    if (supplier_id) where.supplier_id = Number(supplier_id);
    if (status) where.status = status;

    const { rows, count } = await PurchaseOrder.findAndCountAll({
      where,
      include: [{ model: Supplier, attributes: ["id","company_name"] }],
      order: [["createdAt", "DESC"]],
      offset: (Number(page) - 1) * Number(limit),
      limit: Number(limit),
    });

    res.json({ total: count, page: Number(page), rows });
  } catch (e) {
    console.error("List POs failed:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Read one
router.get("/:id", async (req, res) => {
  const po = await PurchaseOrder.findByPk(req.params.id, {
    include: [{ model: Supplier, attributes: ["id","company_name"] }],
  });
  if (!po) return res.status(404).json({ error: "Not found" });
  res.json(po);
});

// Update
router.put("/:id", async (req, res) => {
  const po = await PurchaseOrder.findByPk(req.params.id);
  if (!po) return res.status(404).json({ error: "Not found" });
  await po.update(req.body);
  res.json(po);
});

// Delete
router.delete("/:id", async (req, res) => {
  const rows = await PurchaseOrder.destroy({ where: { id: req.params.id } });
  if (!rows) return res.status(404).json({ error: "Not found" });
  res.status(204).end();
});

module.exports = router;
