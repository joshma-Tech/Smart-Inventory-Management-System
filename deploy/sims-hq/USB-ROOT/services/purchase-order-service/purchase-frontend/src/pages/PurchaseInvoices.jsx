import '../styles/purchase.css';
export default function PurchaseInvoices() {
  return (
    <section style={s.wrap}>
      <h1 style={s.h1}>Purchase Invoices</h1>
      <p style={s.sub}>Record supplier bills. Link to GRNs or save as AP-only.</p>

      <div style={s.actions}>
        <button style={s.primary}>New Invoice</button>
        <button style={s.ghost}>From GRN</button>
      </div>

      <div style={s.card}>
        <p style={s.empty}>No invoices found. Create one from GRN or add a new bill.</p>
      </div>
    </section>
  );
}

const s = styles();
function styles() {
  return baseStyles();
}