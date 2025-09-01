import '../styles/purchase.css';
export default function GoodsReceipts() {
  return (
    <section style={s.wrap}>
      <h1 style={s.h1}>Goods Receipts (GRN)</h1>
      <p style={s.sub}>Record what arrived. Posting increases stock.</p>

      <div style={s.actions}>
        <button style={s.primary}>Receive Against PO</button>
        <button style={s.ghost}>Blind GRN</button>
      </div>

      <div style={s.card}>
        <p style={s.empty}>Nothing to receive. Confirm a PO or create a blind GRN.</p>
      </div>
    </section>
  );
}

const s = styles();
function styles() {
  return baseStyles();
}