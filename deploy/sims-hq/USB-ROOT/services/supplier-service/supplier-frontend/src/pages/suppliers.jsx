// src/pages/suppliers.jsx
import { useEffect, useState } from 'react';
import { listSuppliers, createSupplier, updateSupplier, deleteSupplier } from '../api.js';
import SupplierForm from '../components/SupplierForm.jsx';
import SupplierTable from '../components/SupplierTable.jsx';

export default function SuppliersPage() {
  const [items, setItems] = useState([]);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [mode, setMode] = useState('create');
  const [editing, setEditing] = useState(null);

  const load = async (query = {}) => {
    setLoading(true);
    setMsg('');
    try {
      const data = await listSuppliers(query);
      const rows = Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : []);
      setItems(rows);
    } catch (e) {
      setItems([]); // keep it an array
      setMsg(e.message || 'Failed to load');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const onCreate = () => { setMode('create'); setEditing(null); setShowForm(true); };
  const onEdit = (row) => { setMode('edit'); setEditing(row); setShowForm(true); };

  const onSubmit = async (payload) => {
    try {
      if (mode === 'create') {
        await createSupplier(payload);
        setMsg('✅ Supplier created');
      } else {
        await updateSupplier(editing.id, payload);
        setMsg('✅ Supplier updated');
      }
      setShowForm(false);
      await load({ q });
    } catch (e) {
      setMsg(e.message || 'Action failed');
    }
  };

  const onDeleteRow = async (id) => {
    if (!confirm('Delete this supplier?')) return;
    try {
      await deleteSupplier(id);
      setMsg('🗑️ Supplier deleted');
      await load({ q });
    } catch (e) {
      setMsg(e.message || 'Delete failed');
    }
  };

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Suppliers</h2>
        <div className="flex gap-2">
          <input
            className="border rounded px-3 py-2"
            placeholder="Search name/email/city…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <button className="px-3 py-2 border rounded" onClick={() => load({ q })}>Search</button>
          <button className="px-3 py-2 rounded bg-black text-white" onClick={onCreate}>+ New Supplier</button>
        </div>
      </header>

      {msg && <div className="text-sm text-green-700">{msg}</div>}
      {loading ? <div>Loading…</div> : <SupplierTable items={items} onEdit={onEdit} onDelete={onDeleteRow} />}

      {showForm && (
        <div className="p-4 bg-white border rounded-xl">
          <SupplierForm mode={mode} initial={editing} onSubmit={onSubmit} onCancel={() => setShowForm(false)} />
        </div>
      )}
    </div>
  );
}