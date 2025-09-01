import { useState } from 'react';

export default function BestSupplier() {
  const [form, setForm] = useState({ product: '', qty: 1, needBy: '' });
  const [results, setResults] = useState([]);

  const submit = (e) => {
    e.preventDefault();
    // demo data (replace with API call later)
    setResults([
      { supplier: 'Acme Traders', score: 91, reason: 'Best price, 98% on-time' },
      { supplier: 'Nova Supply', score: 86, reason: 'Fast lead time, low defects' },
      { supplier: 'Prime Corp', score: 79, reason: 'Good fill rate, fair price' },
    ]);
  };

  return (
    <section style={s.wrap}>
      <h1 style={s.h1}>Best Supplier Suggestions</h1>
      <p style={s.sub}>Enter product & qty to see ranked suppliers with reasons.</p>

      <form onSubmit={submit} style={{ ...s.card, display: 'grid', gap: 12 }}>
        <div style={s.row}>
          <input
            style={s.input}
            placeholder="Product (name or SKU)"
            value={form.product}
            onChange={(e) => setForm({ ...form, product: e.target.value })}
          />
          <input
            style={s.input}
            type="number"
            min="1"
            placeholder="Qty"
            value={form.qty}
            onChange={(e) => setForm({ ...form, qty: Number(e.target.value || 1) })}
          />
          <input
            style={s.input}
            type="date"
            value={form.needBy}
            onChange={(e) => setForm({ ...form, needBy: e.target.value })}
          />
          <button style={s.primary} type="submit">Suggest</button>
        </div>
      </form>

      <div style={s.card}>
        {results.length === 0 ? (
          <p style={s.empty}>Start by selecting a product and quantity.</p>
        ) : (
          <table style={s.table}>
            <thead>
              <tr>
                <th style={s.th}>Supplier</th>
                <th style={s.th}>Score</th>
                <th style={s.th}>Reason</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.supplier}>
                  <td style={s.td}>{r.supplier}</td>
                  <td style={s.td}>{r.score}</td>
                  <td style={s.td}>{r.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

const s = styles();
function styles() {
  const b = baseStyles();
  return { ...b };
}