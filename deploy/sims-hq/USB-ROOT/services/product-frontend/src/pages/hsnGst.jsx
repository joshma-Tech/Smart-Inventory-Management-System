import { useState } from 'react';
import PageHeader from '../components/PageHeader';
import { getHSN } from '../api';

export default function HsnGstPage() {
  const [hsn, setHsn] = useState('');
  const [row, setRow] = useState(null);
  const [err, setErr] = useState('');

  async function lookup(e) {
    e.preventDefault();
    setErr('');
    try {
      const r = await getHSN(hsn);
      setRow(r?.data || r || null);
    } catch (e2) {
      setErr(e2.message || 'Lookup failed');
    }
  }

  return (
    <div className="p-4">
      <PageHeader title="HSN / GST" />
      <form onSubmit={lookup} className="flex gap-2 mb-4">
        <input className="border rounded px-2 py-1" placeholder="Enter HSN…" value={hsn} onChange={e=>setHsn(e.target.value)} />
        <button className="bg-black text-white rounded px-3 py-1">Search</button>
      </form>
      {err && <div className="text-red-600 mb-2">{err}</div>}
      {row && (
        <div className="border rounded p-3">
          <div className="text-sm"><span className="font-medium">HSN:</span> {row.hsn || row.code}</div>
          <div className="text-sm"><span className="font-medium">Description:</span> {row.description || '-'}</div>
          <div className="text-sm"><span className="font-medium">GST%:</span> {row.gst_rate ?? row.rate ?? '-'}</div>
        </div>
      )}
    </div>
  );
}