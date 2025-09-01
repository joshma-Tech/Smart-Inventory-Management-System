import '../styles/purchase.css';
export default function PurchaseOrders() {
  return (
    <section style={s.wrap}>
      <h1 style={s.h1}>Purchase Orders</h1>
      <p style={s.sub}>Create and track POs. Draft → Approve/Decline → Confirmed.</p>

      <div style={s.actions}>
        <button style={s.primary}>New PO</button>
        <button style={s.ghost}>Import</button>
      </div>

      <div style={s.card}>
        <p style={s.empty}>No POs yet. Click “New PO” to start.</p>
      </div>
    </section>
  );
}

const s = styles();
function styles() {
  return baseStyles();
}