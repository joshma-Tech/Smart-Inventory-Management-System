import { saveReceive } from "../services/receiving.service.js";

export async function createReceive(req, res, next) {
  try {
    const { purchaseOrderId, supplierId, receivedBy, products = [] } = req.body || {};
    if (!purchaseOrderId) return res.status(400).json({ ok: false, error: "purchaseOrderId is required" });
    if (!Array.isArray(products) || products.length === 0) return res.status(400).json({ ok: false, error: "products[] required" });
    for (const p of products) {
      if (!p?.productId) return res.status(400).json({ ok: false, error: "productId required" });
      if (!(p?.quantity > 0)) return res.status(400).json({ ok: false, error: "quantity must be > 0" });
    }

    const saved = await saveReceive({ purchaseOrderId, supplierId, receivedBy, products });
    return res.status(201).json({ ok: true, saved });
  } catch (err) {
    next(err);
  }
}
