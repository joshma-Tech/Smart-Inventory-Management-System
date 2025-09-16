import '../styles/purchase.css';
export default function SupplierPayments() {
  return (
    <section style={s.wrap}>
      <h1 style={s.h1}>Supplier Payments</h1>
      <p style={s.sub}>Pay/adjust supplier balances, including opening balance.</p>

      <div style={s.actions}>
        <button style={s.primary}>New Payment</button>
        <button style={s.ghost}>Record Opening Balance</button>
      </div>

      <div style={s.card}>
        <p style={s.empty}>No payments yet. Select a supplier to begin.</p>
      </div>
    </section>
  );
}

const s = styles();
function styles() {
  return baseStyles();
}