import { useEffect, useMemo, useState } from 'react';
import {
  fetchDesignations,
  createDesignation,
  updateDesignation,
  disableDesignation,
  fetchAllPermissions,
  fetchPermissionsByDesignation,
  assignPermission,
} from '../api/api.js';

import '../styles/users/users.css';
// src/pages/designation.jsx
import DesignationModal from '../components/designations/DesignationModal.jsx';

function toTitle(s='') {
  return String(s).replace(/[_\-\.]/g,' ').replace(/\b\w/g, (m) => m.toUpperCase());
}

export default function DesignationsPage() {
  const [designations, setDesignations] = useState([]);
  const [allPerms, setAllPerms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = async () => {
    setLoading(true);
    setMsg('');
    try {
      const [d, p] = await Promise.all([fetchDesignations(), fetchAllPermissions()]);
      const dx = Array.isArray(d) ? d : (d?.data || []);
      const px = Array.isArray(p) ? p : (p?.data || []);
      setDesignations(dx);
      setAllPerms(px);
    } catch (e) {
      setMsg(e?.message || 'Failed to load designations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return designations;
    return designations.filter(d => (d.name || '').toLowerCase().includes(term));
  }, [designations, q]);

  const onCreate = () => { setEditing(null); setOpen(true); };
  const onEdit = (d) => { setEditing(d); setOpen(true); };

  const handleSave = async ({ id, name, permissionIds }) => {
    setMsg('');
    try {
      let desigId = id;
      if (id) {
        // update name if changed
        await updateDesignation(id, { name });
      } else {
        const r = await createDesignation({ name });
        desigId = r?.id ?? r?.data?.id; // support either shape
      }
      // assign permissions
      await assignPermission({ designationId: desigId, permissionIds: Array.from(new Set(permissionIds)) });
      setMsg('✅ Saved');
      setOpen(false);
      await load();
    } catch (e) {
      setMsg(e?.message || 'Save failed');
    }
  };

  const handleDisable = async (d) => {
    if (!d?.id) return;
    if (!confirm(`Disable designation "${d.name}"? Users linked to it may be affected.`)) return;
    try {
      await disableDesignation(d.id, {});
      setMsg('🗑 Designation disabled');
      await load();
    } catch (e) {
      setMsg(e?.message || 'Disable failed');
    }
  };

  return (
    <div className="um-scope">
      <h2 className="um-title">Designations</h2>

      {/* Search + Add */}
      <div className="um-search-block">
        <div className="um-search">
          <input
            placeholder="Search designation…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <span className="icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
          </span>
        </div>

        <button className="btn primary sm um-add" onClick={onCreate}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{width:18,height:18}}>
            <path d="M12 5v14M5 12h14"></path>
          </svg>
          Add New Designation
        </button>
      </div>

      {msg && <div className="um-msg">{msg}</div>}

    {/* List */}
{loading ? (
  <div className="p-6">Loading…</div>
) : filtered.length === 0 ? (
  <div className="p-6" style={{ color: '#6b7280' }}>No designations</div>
) : (
  <div className="um-list">
    {filtered.map((d) => (
      <div
        key={d.id}
        className="um-list-row"
        role="button"
        tabIndex={0}
        onClick={() => onEdit(d)}
        onKeyDown={(e) => { if (e.key === 'Enter') onEdit(d); }}
        title="Click to edit"
      >
        <div className="info">
          <div className="title">{d.name}</div>
        </div>

        {/* ID on the right */}
        <div className="idpill">ID #{d.id}</div>

        {/* right-side delete (don’t trigger row click) */}
        <div className="actions">
          <button
  className="btn sm danger icon"
  onClick={(e) => { e.stopPropagation(); handleDisable(d); }}
  aria-label="Delete designation"
  title="Delete"
>
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    {/* lid / small top line */}
    <path d="M4 7h16" />
    {/* body with rounded bottom; the side rails */}
    <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
    {/* inner bars */}
    <path d="M10 11v6M14 11v6" />
    {/* lid handle & shoulders */}
    <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
  </svg>
</button>
        </div>
      </div>
    ))}
  </div>
)}
      {/* Modal */}
      <DesignationModal
        open={open}
        onClose={() => setOpen(false)}
        editing={editing}
        allPermissions={allPerms}
        loadPermissionsByDesignation={fetchPermissionsByDesignation}
        onSave={handleSave}
      />
    </div>
  );
}