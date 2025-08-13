import pool from "../config/db.js";

export async function saveReceive({ purchaseOrderId, supplierId, receivedBy, products }) {
  const sql = `
    INSERT INTO received_stock
      (purchase_order_id, supplier_id, product_id, quantity, batch_no, expiry_date, received_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const p of products) {
      await conn.execute(sql, [
        purchaseOrderId,
        supplierId || null,
        p.productId,
        Number(p.quantity || 0),
        p.batchNo || null,
        p.expiryDate || null,
        receivedBy || null,
      ]);
    }
    await conn.commit();
    return products.length;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
