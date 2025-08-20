import { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader';
import { listProducts } from '../api';

export default function ProductCataloguePage() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const r = await listProducts(q ? { q } : {});
        setRows(r?.data || r || []);
      } catch (e) {
        setErr(e.message || 'Failed to load products');
      }
    })();
  }, [q]);

  return (
    <div className="p-4">
      <PageHeader
        title="Product Catalogue"
        right={(
          <input
            className="border rounded px-2 py-1 text-sm"
            placeholder="Search…"
            value={q}
            onChange={e => setQ(e.target.value)}
          />
        )}
      />

      {err && <div className="text-red-600 mb-3">{err}</div>}

      <div className="overflow-x-auto">
        <table className="min-w-full border rounded">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-3 py-2 text-left text-sm font-medium">ID</th>
              <th className="px-3 py-2 text-left text-sm font-medium">Name</th>
              <th className="px-3 py-2 text-left text-sm font-medium">Code/SKU</th>
              <th className="px-3 py-2 text-left text-sm font-medium">Active</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="border-t">
                <td className="px-3 py-2 text-sm">{p.id}</td>
                <td className="px-3 py-2 text-sm">{p.name || p.title}</td>
                <td className="px-3 py-2 text-sm">{p.code || p.sku || '-'}</td>
                <td className="px-3 py-2 text-sm">{String(p.is_active ?? true)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td className="px-3 py-6 text-sm text-gray-500" colSpan={4}>No products yet</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}