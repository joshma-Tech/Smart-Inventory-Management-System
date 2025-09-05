// src/components/purchaseorders/Lines.jsx
import { useRef, useState } from 'react';
import { addLine, deleteLine } from './poApi';

const N = (v) => (v === '' || v === undefined || v === null ? undefined : Number(v));

export default function Lines({ po, onChanged }) {
  const [form, setForm] = useState({
    product_name: '', sku: '', qty: 1, unit_price: 0, tax_rate: 0,
    discount_type: 'amount', discount_value: 0, notes: ''
  });
  const [busy, setBusy] = useState(false);
  const draft = po.status === 'draft';
  const prodRef = useRef(null);

  const submit = async (e) => {
    e?.preventDefault?.();
    setBusy(true);
    try {
      await addLine(po.id, {
        product_name: form.product_name || undefined,
        sku: form.sku || undefined,
        qty: N(form.qty) ?? 0,
        unit_price: N(form.unit_price) ?? 0,
        tax_rate: N(form.tax_rate) ?? 0,
        discount_type: form.discount_type,
        discount_value: N(form.discount_value) ?? 0,
        notes: form.notes || undefined,
      });
      setForm({ product_name: '', sku: '', qty: 1, unit_price: 0, tax_rate: 0, discount_type: 'amount', discount_value: 0, notes: '' });
      onChanged();
      prodRef.current?.focus();
    } finally { setBusy(false); }
  };

  const fmt = (n) => (n ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const lineAmount = (l) => {
    const qty = Number(l.qty || 0);
    const unit = Number(l.price_unit || l.unit_price || 0);
    const base = qty * unit;
    const disc = l.discount_type === 'percent'
      ? base * (Number(l.discount_value || 0) / 100)
      : Number(l.discount_value || 0);
    const taxedBase = Math.max(base - disc, 0);
    const tax = taxedBase * (Number(l.tax_rate || 0) / 100);
    return taxedBase + tax;
  };

  return (
    <div>
      <style>{`
        .lin-head{display:flex; align-items:center; justify-content:space-between; margin-bottom:8px}
        .lin-title{font-weight:700; color:#111827}
        .lin-scan{border:1px solid #E5E7EB; background:#fff; border-radius:10px; height:36px; padding:0 12px; font-weight:600}
        .lin-table{width:100%; border-collapse:separate; border-spacing:0; border:1px solid #E5E7EB; border-radius:12px; overflow:hidden}
        .lin-table th{background:#F3F4F6; padding:10px; text-align:left; font-weight:700; color:#374151; border-right:1px solid #EAECEF}
        .lin-table th:last-child{border-right:none}
        .lin-table td{padding:10px; border-top:1px solid #EEF2F7; border-right:1px solid #F1F5F9; vertical-align:middle}
        .lin-table td:last-child{border-right:none}
        .lin-row:hover{background:#FAFAFB}
        .lin-empty{color:#6B7280; text-align:center; padding:24px}
        .lin-dash{border:2px dashed #9CA3AF; border-radius:12px; padding:12px; text-align:center; color:#6B7280; cursor:text}
        .lin-form{display:grid; gap:8px; grid-template-columns: 2fr 1fr .7fr .9fr .9fr .7fr 1.5fr; margin-top:10px}
        .lin-inp{height:36px; border:1px solid #E5E7EB; border-radius:10px; padding:0 10px}
        .lin-btn{background:#4F46E5; color:#fff; border:none; border-radius:10px; height:36px; padding:0 14px; font-weight:700}
        .lin-del{border:1px solid #E5E7EB; background:#fff; border-radius:8px; padding:4px 8px}
      `}</style>

      <div className="lin-head">
        <div className="lin-title">Items / Services</div>
        <button className="lin-scan" type="button" onClick={() => prodRef.current?.focus()}>
          Scan Barcode
        </button>
      </div>

      <table className="lin-table">
        <thead>
          <tr>
            <th style={{width:48}}>No</th>
            <th>Item / Service</th>
            <th style={{width:110}}>HSN / SAC</th>
            <th style={{width:90}}>Qty</th>
            <th style={{width:120}}>Price / Item (₹)</th>
            <th style={{width:110}}>Discount</th>
            <th style={{width:80}}>Tax %</th>
            <th style={{width:130}}>Amount (₹)</th>
            <th style={{width:80}}></th>
          </tr>
        </thead>
        <tbody>
          {(po.lines || []).map((l, idx) => (
            <tr key={l.id} className="lin-row">
              <td>{l.line_no ?? (idx + 1)}</td>
              <td>{l.product_name || l.sku}</td>
              <td>{l.hsn || '-'}</td>
              <td className="text-right">{l.qty}</td>
              <td className="text-right">{fmt(l.price_unit ?? l.unit_price)}</td>
              <td className="text-right">
                {l.discount_type === 'percent' ? `${l.discount_value}%` : fmt(l.discount_value)}
              </td>
              <td className="text-right">{l.tax_rate}</td>
              <td className="text-right">{fmt(lineAmount(l))}</td>
              <td className="text-right">
                {draft && (
                  <button className="lin-del"
                          onClick={async () => { await deleteLine(po.id, l.id); onChanged(); }}>
                    Delete
                  </button>
                )}
              </td>
            </tr>
          ))}

          {/* Dashed “+ Add Item” row */}
          {draft && (
            <tr>
              <td colSpan={9}>
                <div className="lin-dash" onClick={() => prodRef.current?.focus()}>
                  + Add Item
                </div>
              </td>
            </tr>
          )}

          {!po.lines?.length && !draft && (
            <tr><td className="lin-empty" colSpan={9}>No lines.</td></tr>
          )}
        </tbody>
      </table>

      {/* Add form, styled to align with table */}
      {draft && (
        <form onSubmit={submit} className="lin-form">
          <input
            ref={prodRef}
            className="lin-inp"
            placeholder="Product name *"
            value={form.product_name}
            onChange={(e)=>setForm({...form, product_name:e.target.value})}
            required
          />
          <input
            className="lin-inp"
            placeholder="SKU / HSN"
            value={form.sku}
            onChange={(e)=>setForm({...form, sku:e.target.value})}
          />
          <input
            className="lin-inp" type="number" step="0.001" placeholder="Qty"
            value={form.qty} onChange={(e)=>setForm({...form, qty:e.target.value})}
          />
          <input
            className="lin-inp" type="number" step="0.01" placeholder="Unit price"
            value={form.unit_price} onChange={(e)=>setForm({...form, unit_price:e.target.value})}
          />
          <select
            className="lin-inp"
            value={form.discount_type}
            onChange={(e)=>setForm({...form, discount_type:e.target.value})}
          >
            <option value="amount">Disc (₹)</option>
            <option value="percent">Disc (%)</option>
          </select>
          <input
            className="lin-inp" type="number" step="0.01" placeholder="Disc value"
            value={form.discount_value} onChange={(e)=>setForm({...form, discount_value:e.target.value})}
          />
          <input
            className="lin-inp" type="number" step="0.01" placeholder="Tax %"
            value={form.tax_rate} onChange={(e)=>setForm({...form, tax_rate:e.target.value})}
          />
          <button disabled={busy} className="lin-btn">Add line</button>
        </form>
      )}
    </div>
  );
}