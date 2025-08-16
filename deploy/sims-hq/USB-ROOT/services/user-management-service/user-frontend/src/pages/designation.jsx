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
        <div className="um-grid um-grid-square">
          {filtered.map((d) => (
            <div key={d.id} className="um-card um-card-vertical">
              <div className="um-card-text" style={{textAlign:'center'}}>
                <div className="name" style={{fontSize:18}}>{toTitle(d.name)}</div>
                <div className="meta" style={{marginTop:6}}>
                  ID #{d.id}
                </div>
              </div>

              <div style={{display:'flex', gap:8, marginTop:14}}>
                <button className="btn sm" onClick={() => onEdit(d)} title="Edit">
                  ✏️ Edit
                </button>
                <button className="btn sm" onClick={() => handleDisable(d)} title="Disable">
                  🗑 Disable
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