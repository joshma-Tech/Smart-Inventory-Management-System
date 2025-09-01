import '../styles/purchase.css';
export default function PurchaseReturns() {
  return (
    <section style={s.wrap}>
      <h1 style={s.h1}>Purchase Returns</h1>
      <p style={s.sub}>Send items back to supplier. Posting reduces stock.</p>

      <div style={s.actions}>
        <button style={s.primary}>New Return</button>
        <button style={s.ghost}>From GRN</button>
      </div>

      <div style={s.card}>
        <p style={s.empty}>No returns created. Start a return from a GRN.</p>
      </div>
    </section>
  );
}

const s = styles();
function styles() {
  return baseStyles();
}