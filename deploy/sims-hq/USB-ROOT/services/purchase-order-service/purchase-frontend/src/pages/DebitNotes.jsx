import '../styles/purchase.css';
export default function DebitNotes() {
  return (
    <section style={s.wrap}>
      <h1 style={s.h1}>Debit Notes</h1>
      <p style={s.sub}>Credits from returns or price differences. Apply to invoices.</p>

      <div style={s.actions}>
        <button style={s.primary}>New Debit Note</button>
        <button style={s.ghost}>From Return</button>
      </div>

      <div style={s.card}>
        <p style={s.empty}>No debit notes yet. Create one from a return.</p>
      </div>
    </section>
  );
}

const s = styles();
function styles() {
  return baseStyles();
}