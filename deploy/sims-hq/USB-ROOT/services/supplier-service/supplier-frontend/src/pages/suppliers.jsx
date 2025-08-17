// src/pages/Supplier.jsx
import { useEffect, useMemo, useState } from 'react';
import { listSuppliers, createSupplier, updateSupplier, deleteSupplier } from '../api.js';
import SupplierCard from '../components/SupplierCard.jsx';
import SupplierModal from '../components/SupplierModal.jsx';
import '../styles/supplier.css';

// Normalize error messages (handles JSON strings like {"ok":false,"message":"..."})
const prettyError = (err) => {
  const raw = err?.message || String(err || '');
  try {
    const obj = JSON.parse(raw);
    if (obj && (obj.message || obj.error)) return obj.message || obj.error;
  } catch {}
  return raw || 'Something went wrong';
};

export default function SuppliersPage() {
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = async (params = {}) => {
    setLoading(true);
    setMsg('');
    try {
      const data = await listSuppliers(params);
      const rows = Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : []);
      setItems(rows);
    } catch (e) {
      setItems([]);
      setMsg(prettyError(e) || 'Failed to load suppliers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // Group by state (like departments)
  const groups = useMemo(() => {
    const by = new Map();
    for (const s of items) {
      const k = s.state?.trim() || 'Unspecified';
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(s);
    }
    return Array.from(by.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([state, rows]) => ({ state, rows }));
  }, [items]);

  const openCreate = () => { setEditing(null); setOpen(true); };
  const openEdit = (row) => { setEditing(row); setOpen(true); };

  const handleSave = async (payload) => {
    try {
      if (editing?.id) {
        await updateSupplier(editing.id, payload);
        setMsg('✅ Supplier updated');
      } else {
        await createSupplier(payload);
        setMsg('✅ Supplier created');
      }
      setOpen(false);
      await load({ q });
    } catch (e) {
      setMsg(prettyError(e) || 'Save failed');
    }
  };

  const handleDelete = async () => {
    if (!editing?.id) return;
    if (!confirm(`Delete supplier "${editing.company_name}"?`)) return;
    try {
      await deleteSupplier(editing.id);
      setMsg('🗑️ Supplier deleted');
      setOpen(false);
      await load({ q });
    } catch (e) {
      setMsg(prettyError(e) || 'Delete failed');
    }
  };

  const triggerSearch = (e) => {
    if (e.key === 'Enter') load({ q });
  };

  return (
    <div className="um-scope">
      <h2 className="um-title">Suppliers</h2>

      {/* Search + New */}
      <div className="um-search-block">
        <div className="um-search">
          <input
            placeholder="Search name / email / city…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={triggerSearch}
          />
          <span className="icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
          </span>
        </div>

        <button className="btn sm primary um-add" onClick={openCreate}>
          + New Supplier
        </button>
      </div>

      {msg && <div className="um-msg">{msg}</div>}

      {loading ? (
        <div className="p-6">Loading…</div>
      ) : groups.length === 0 ? (
        <div className="p-6" style={{ color: '#6b7280' }}>No suppliers</div>
      ) : (
        <div className="um-section-stack">
          {groups.map(({ state, rows }) => (
            <section key={state} className="um-section">
              <div className="um-dept-pill">
                <span>{state}</span>
                <span className="count">{rows.length}</span>
              </div>

              <div className="um-grid um-grid-square">
                {rows.map(s => (
                  <SupplierCard key={s.id} s={s} onClick={openEdit} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <SupplierModal
  open={open}
  onClose={() => setOpen(false)}
  mode={editing ? 'edit' : 'create'}
  initial={editing}
  onSave={handleSave}
  onDelete={editing ? handleDelete : undefined}
/>
    </div>
  );
}