// src/remote/hsnGst.remote.jsx
import { useEffect, useMemo, useState } from 'react';
import { listHSN, createHSN, updateHSN, deleteHSNSchedule } from '../api';

function Field({ label, children, req }) {
  return (
    <label className="grid gap-1">
      <span className="text-xs text-gray-600 font-semibold">
        {label} {req ? <span className="text-red-600">*</span> : null}
      </span>
      {children}
    </label>
  );
}

export default function ProductHsnPage() {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // create / edit form
  const [form, setForm] = useState({
    hsn_code: '',
    gst_rate: '',
    description: '',
    effective_from: '',
    auto_close_prev: true,
  });

  async function load() {
    setBusy(true); setErr(''); setMsg('');
    try {
      const r = await listHSN(q || undefined);
      setRows(r?.data || r || []);
    } catch (e) {
      setErr(e.message || 'Failed to load HSNs');
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [q]);

  async function onCreate(e) {
    e.preventDefault();
    setBusy(true); setErr(''); setMsg('');
    try {
      const payload = {
        hsn_code: String(form.hsn_code || '').trim(),
        gst_rate: Number(form.gst_rate),
        description: form.description || null,
        effective_from: form.effective_from, // YYYY-MM-DD
        auto_close_prev: !!form.auto_close_prev,
      };
      if (!/^\d{6}$/.test(payload.hsn_code)) throw new Error('HSN must be 6 digits');
      if (!payload.effective_from) throw new Error('effective_from is required');

      await createHSN(payload);
      setMsg('Saved');
      setForm({ hsn_code: '', gst_rate: '', description: '', effective_from: '', auto_close_prev: true });
      load();
    } catch (e2) {
      setErr(e2.message || 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function onUpdate(hsn_code, effective_from, nextRate) {
    setBusy(true); setErr(''); setMsg('');
    try {
      await updateHSN(hsn_code, { gst_rate: Number(nextRate) });
      setMsg('Updated');
      load();
    } catch (e2) {
      setErr(e2.message || 'Update failed');
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(hsn_code, effective_from) {
    if (!window.confirm(`Delete schedule ${hsn_code} @ ${effective_from}?`)) return;
    setBusy(true); setErr(''); setMsg('');
    try {
      await deleteHSNSchedule(hsn_code, effective_from);
      setMsg('Deleted');
      load();
    } catch (e2) {
      setErr(e2.message || 'Delete failed');
    } finally {
      setBusy(false);
    }
  }

  // group by HSN for nicer view
  const grouped = useMemo(() => {
    const m = new Map();
    for (const r of rows) {
      const key = r.hsn_code;
      if (!m.has(key)) m.set(key, []);
      m.get(key).push(r);
    }
    // sort each group by effective_from desc
    for (const [k, arr] of m) {
      arr.sort((a,b) => (a.effective_from < b.effective_from ? 1 : -1));
      m.set(k, arr);
    }
    return m;
  }, [rows]);

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">HSN / GST</h1>
        <div className="flex gap-2">
          <input
            className="border rounded px-3 py-2 text-sm w-60"
            placeholder="Search HSN or text…"
            value={q}
            onChange={e=>setQ(e.target.value)}
          />
          <button onClick={load} className="bg-black text-white rounded px-3 py-2 text-sm">Refresh</button>
        </div>
      </div>

      {err && <div className="text-red-600 text-sm">{err}</div>}
      {msg && <div className="text-green-700 text-sm">{msg}</div>}
      {busy && <div className="text-gray-500 text-sm">Working…</div>}

      <form onSubmit={onCreate} className="grid grid-cols-4 gap-3 border rounded p-3">
        <Field label="HSN Code" req>
          <input value={form.hsn_code} onChange={e=>setForm(f=>({ ...f, hsn_code:e.target.value }))} className="border rounded px-2 py-1" placeholder="6 digits" />
        </Field>
        <Field label="GST %" req>
          <input value={form.gst_rate} onChange={e=>setForm(f=>({ ...f, gst_rate:e.target.value }))} className="border rounded px-2 py-1" type="number" step="0.01" />
        </Field>
        <Field label="Effective From" req>
          <input value={form.effective_from} onChange={e=>setForm(f=>({ ...f, effective_from:e.target.value }))} className="border rounded px-2 py-1" type="date" />
        </Field>
        <Field label="Auto-close previous?">
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.auto_close_prev} onChange={e=>setForm(f=>({ ...f, auto_close_prev:e.target.checked }))} />
            <span>Yes</span>
          </label>
        </Field>
        <Field label="Description" className="col-span-4">
          <input value={form.description} onChange={e=>setForm(f=>({ ...f, description:e.target.value }))} className="border rounded px-2 py-1 w-full" placeholder="(optional)" />
        </Field>
        <div className="col-span-4 flex justify-end">
          <button disabled={busy} className="bg-black text-white rounded px-4 py-2 text-sm disabled:opacity-50">
            {busy ? 'Saving…' : 'Add schedule'}
          </button>
        </div>
      </form>

      {[...grouped.entries()].map(([hsn, arr]) => (
        <div key={hsn} className="border rounded">
          <div className="px-3 py-2 font-semibold bg-gray-50 flex items-center justify-between">
            <div>HSN {hsn}</div>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-semibold">Effective From</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold">Effective To</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold">GST %</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold">Description</th>
                  <th className="px-3 py-2 text-right text-xs font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {arr.map(r => (
                  <tr key={`${r.hsn_code}-${r.effective_from}`} className="border-t">
                    <td className="px-3 py-2 text-sm">{r.effective_from}</td>
                    <td className="px-3 py-2 text-sm">{r.effective_to || '-'}</td>
                    <td className="px-3 py-2 text-sm">
                      <InlineRateEditor
                        value={r.gst_rate}
                        onChange={(next) => onUpdate(r.hsn_code, r.effective_from, next)}
                      />
                    </td>
                    <td className="px-3 py-2 text-sm">{r.description || '-'}</td>
                    <td className="px-3 py-2 text-sm text-right">
                      <button
                        className="text-red-600 hover:underline"
                        onClick={() => onDelete(r.hsn_code, r.effective_from)}
                      >
                        Delete row
                      </button>
                    </td>
                  </tr>
                ))}
                {arr.length === 0 && (
                  <tr><td className="px-3 py-6 text-sm text-gray-500" colSpan={5}>No schedules</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}

function InlineRateEditor({ value, onChange }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(String(value));
  useEffect(()=>setV(String(value)), [value]);

  if (!editing) {
    return (
      <div className="flex items-center gap-2">
        <span>{value}</span>
        <button className="text-xs underline" onClick={()=>setEditing(true)}>edit</button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <input className="border rounded px-2 py-1 text-sm w-24" type="number" step="0.01" value={v} onChange={e=>setV(e.target.value)} />
      <button className="text-xs underline" onClick={()=>{ onChange(v); setEditing(false); }}>save</button>
      <button className="text-xs text-gray-500 underline" onClick={()=>{ setV(String(value)); setEditing(false); }}>cancel</button>
    </div>
  );
}