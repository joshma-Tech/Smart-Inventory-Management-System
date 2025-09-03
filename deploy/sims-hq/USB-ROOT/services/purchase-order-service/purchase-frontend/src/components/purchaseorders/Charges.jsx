import { useState } from 'react';
import { addCharge, deleteCharge } from './poApi';

export default function Charges({ po, onChanged }) {
  const [form, setForm] = useState({ label: '', calc_mode: 'flat', value: 0, tax_rate: 0 });
  const draft = po.status === 'draft';

  const submit = async (e) => {
    e.preventDefault?.();
    await addCharge(po.id, {
      label: form.label,
      calc_mode: form.calc_mode,
      value: Number(form.value || 0),
      tax_rate: Number(form.tax_rate || 0),
    });
    setForm({ label: '', calc_mode: 'flat', value: 0, tax_rate: 0 });
    onChanged();
  };

  return (
    <div className="space-y-2">
      <div className="font-semibold">Charges</div>
      <div className="overflow-auto">
        <table className="min-w-[560px] w-full border">
          <thead className="bg-gray-50">
            <tr>
              <th className="text-left p-2 border-b">Label</th>
              <th className="text-left p-2 border-b">Mode</th>
              <th className="text-right p-2 border-b">Value</th>
              <th className="text-right p-2 border-b">Tax %</th>
              <th className="p-2 border-b"></th>
            </tr>
          </thead>
          <tbody>
            {(po.charges || []).map(c => (
              <tr key={c.id} className="hover:bg-gray-50">
                <td className="p-2 border-b">{c.label}</td>
                <td className="p-2 border-b">{c.calc_mode}</td>
                <td className="p-2 border-b text-right">{c.value}</td>
                <td className="p-2 border-b text-right">{c.tax_rate}</td>
                <td className="p-2 border-b text-right">
                  {draft && (
                    <button className="px-2 py-1 border rounded"
                      onClick={async ()=>{ await deleteCharge(po.id, c.id); onChanged(); }}>
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {!po.charges?.length && <tr><td className="p-4 text-center text-gray-500" colSpan={5}>No charges.</td></tr>}
          </tbody>
        </table>
      </div>

      {draft && (
        <form onSubmit={submit} className="grid gap-2 md:grid-cols-5 border rounded p-3">
          <input className="border rounded px-2 py-1 md:col-span-2" placeholder="Label"
            value={form.label} onChange={(e)=>setForm({...form, label:e.target.value})} required />
          <select className="border rounded px-2 py-1"
            value={form.calc_mode} onChange={(e)=>setForm({...form, calc_mode:e.target.value})}>
            <option value="flat">Flat</option>
            <option value="percent">Percent of subtotal</option>
          </select>
          <input className="border rounded px-2 py-1" type="number" step="0.01" placeholder="Value"
            value={form.value} onChange={(e)=>setForm({...form, value:e.target.value})} />
          <input className="border rounded px-2 py-1" type="number" step="0.01" placeholder="Tax %"
            value={form.tax_rate} onChange={(e)=>setForm({...form, tax_rate:e.target.value})} />
          <div className="md:col-span-5">
            <button className="px-3 py-1 rounded bg-blue-600 text-white">Add charge</button>
          </div>
        </form>
      )}
    </div>
  );
}