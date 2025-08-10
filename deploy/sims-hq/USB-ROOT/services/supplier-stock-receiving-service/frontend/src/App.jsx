import { useState } from "react";
import { postReceiveStock } from "./api";

export default function App() {
  const [po, setPo] = useState("PO123");
  const [productId, setProductId] = useState("PRD001");
  const [qty, setQty] = useState(10);
  const [msg, setMsg] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        purchaseOrderId: po,
        supplierId: "SUP001",
        products: [{ productId, quantity: Number(qty), batchNo: "B1", expiryDate: "2026-01-01" }],
        receivedBy: "Dan Vann"
      };
      const res = await postReceiveStock(payload);
      setMsg("Success: " + JSON.stringify(res));
    } catch (err) {
      setMsg("Error: " + err.message);
    }
  };

  return (
    <div style={{ padding: 24 }}>
      <h2>Supplier Stock Receiving</h2>
      <form onSubmit={submit}>
        <div>PO: <input value={po} onChange={e=>setPo(e.target.value)} /></div>
        <div>Product: <input value={productId} onChange={e=>setProductId(e.target.value)} /></div>
        <div>Qty: <input type="number" value={qty} onChange={e=>setQty(e.target.value)} /></div>
        <button type="submit">Submit</button>
      </form>
      <pre>{msg}</pre>
    </div>
  );
}
