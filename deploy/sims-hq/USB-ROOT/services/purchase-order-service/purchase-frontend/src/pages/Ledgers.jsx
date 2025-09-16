import '../styles/purchase.css';
export default function Ledgers() {
  return (
    <section style={s.wrap}>
      <h1 style={s.h1}>Ledgers & Registers</h1>
      <p style={s.sub}>Supplier ledger, GRN register, purchase register. Filter & export.</p>

      <div style={s.actions}>
        <button style={s.primary}>Supplier Ledger</button>
        <button style={s.ghost}>Purchase Register</button>
        <button style={s.ghost}>GRN Register</button>
      </div>

      <div style={s.card}>
        <p style={s.empty}>No entries for the selected period.</p>
      </div>
    </section>
  );
}

const s = styles();
function styles() {
  return baseStyles();
}