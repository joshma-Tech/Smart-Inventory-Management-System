import { useState } from 'react';
import { addLine, updateLine, deleteLine } from './poApi';

const N = (v) => (v === '' || v === undefined || v === null ? undefined : Number(v));

export default function Lines({ po, onChanged }) {
  const [form, setForm] = useState({
    product_name: '', sku: '', qty: 1, unit_price: 0, tax_rate: 0,
    discount_type: 'amount', discount_value: 0, notes: ''
  });
  const [busy, setBusy] = useState(false);
  const draft = po.status === 'draft';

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
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-2">
      <div className="font-semibold">Lines</div>
      <div className="overflow-auto">
        <table className="min-w-[720px] w-full border">
          <thead className="bg-gray-50">
            <tr>
              <th className="text-left p-2 border-b">#</th>
              <th className="text-left p-2 border-b">Product</th>
              <th className="text-right p-2 border-b">Qty</th>
              <th className="text-right p-2 border-b">Unit</th>
              <th className="text-right p-2 border-b">Disc</th>
              <th className="text-right p-2 border-b">Tax %</th>
              <th className="p-2 border-b"></th>
            </tr>
          </thead>
          <tbody>
            {(po.lines || []).map(l => (
              <tr key={l.id} className="hover:bg-gray-50">
                <td className="p-2 border-b">{l.line_no}</td>
                <td className="p-2 border-b">{l.product_name || l.sku}</td>
                <td className="p-2 border-b text-right">{l.qty}</td>
                <td className="p-2 border-b text-right">{l.price_unit}</td>
                <td className="p-2 border-b text-right">
                  {l.discount_type === 'percent' ? `${l.discount_value}%` : l.discount_value}
                </td>
                <td className="p-2 border-b text-right">{l.tax_rate}</td>
                <td className="p-2 border-b text-right">
                  {draft && (
                    <button className="px-2 py-1 border rounded"
                      onClick={async () => { await deleteLine(po.id, l.id); onChanged(); }}>
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {!po.lines?.length && (
              <tr><td className="p-4 text-center text-gray-500" colSpan={7}>No lines.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {draft && (
        <form onSubmit={submit} className="grid gap-2 md:grid-cols-6 border rounded p-3">
          <input className="border rounded px-2 py-1 md:col-span-2" placeholder="Product name *"
            value={form.product_name} onChange={(e)=>setForm({...form, product_name:e.target.value})} required />
          <input className="border rounded px-2 py-1" placeholder="SKU"
            value={form.sku} onChange={(e)=>setForm({...form, sku:e.target.value})} />
          <input className="border rounded px-2 py-1" type="number" step="0.001" placeholder="Qty"
            value={form.qty} onChange={(e)=>setForm({...form, qty:e.target.value})} />
          <input className="border rounded px-2 py-1" type="number" step="0.01" placeholder="Unit price"
            value={form.unit_price} onChange={(e)=>setForm({...form, unit_price:e.target.value})} />
          <select className="border rounded px-2 py-1"
            value={form.discount_type} onChange={(e)=>setForm({...form, discount_type:e.target.value})}>
            <option value="amount">Disc (amount)</option>
            <option value="percent">Disc (%)</option>
          </select>
          <input className="border rounded px-2 py-1" type="number" step="0.01" placeholder="Discount value"
            value={form.discount_value} onChange={(e)=>setForm({...form, discount_value:e.target.value})} />
          <input className="border rounded px-2 py-1" type="number" step="0.01" placeholder="Tax %"
            value={form.tax_rate} onChange={(e)=>setForm({...form, tax_rate:e.target.value})} />
          <input className="border rounded px-2 py-1 md:col-span-2" placeholder="Notes"
            value={form.notes} onChange={(e)=>setForm({...form, notes:e.target.value})} />
          <div className="md:col-span-6 flex gap-2">
            <button disabled={busy} className="px-3 py-1 rounded bg-blue-600 text-white">Add line</button>
          </div>
        </form>
      )}
    </div>
  );
}