// src/pages/user-dashboard.jsx
import { useEffect, useMemo, useState } from 'react';
import {
  fetchUsers,
  fetchDesignations,
  fetchDepartments,
  fetchBranches,
  createUser,
  updateUser,
  deleteUser,
} from '../api/api.js';

import '../styles/users/users.css';
import UserCard from '../components/users/UserCard.jsx';
import UserModal from '../components/users/UserModal.jsx';

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const [q, setQ] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = async () => {
    setLoading(true);
    setMsg('');
    try {
      const [u, d, dp, br] = await Promise.allSettled([
        fetchUsers(),
        fetchDesignations(),
        fetchDepartments(),
        fetchBranches(),
      ]);

      const ux  = u.status  === 'fulfilled' ? (Array.isArray(u.value)  ? u.value  : (u.value?.data || [])) : [];
      const dx  = d.status  === 'fulfilled' ? (Array.isArray(d.value)  ? d.value  : (d.value?.data || [])) : [];
      const dpx = dp.status === 'fulfilled' ? (Array.isArray(dp.value) ? dp.value : (dp.value?.data || [])) : [];
      const brx = br.status === 'fulfilled' ? (Array.isArray(br.value) ? br.value : (br.value?.data || [])) : [];

      setUsers(ux); setDesignations(dx); setDepartments(dpx); setBranches(brx);
    } catch (e) {
      setMsg(e?.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const designationMap = useMemo(() => {
    const m = new Map();
    for (const d of designations) m.set(d.id, d.name);
    return m;
  }, [designations]);

  const departmentMap = useMemo(() => {
    const m = new Map();
    for (const d of departments) m.set(d.id, d.name);
    return m;
  }, [departments]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return users;
    return users.filter(u => {
      const name = `${u.firstName || ''} ${u.lastName || ''} ${u.username || ''}`.toLowerCase();
      return name.includes(term);
    });
  }, [users, q]);

  const groups = useMemo(() => {
    const map = new Map();
    for (const u of filtered) {
      const key = u.departmentId ?? 'none';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(u);
    }
    const arr = [];
    for (const [key, arrUsers] of map.entries()) {
      const label = key === 'none' ? 'Unassigned' : (departmentMap.get(key) || `Department #${key}`);
      arr.push({ id: key, label, users: arrUsers });
    }
    arr.sort((a,b) => String(a.label).localeCompare(String(b.label)));
    return arr;
  }, [filtered, departmentMap]);

  const openCreate = () => { setEditing(null); setModalOpen(true); };
  const openEdit   = (u) => { setEditing(u); setModalOpen(true); };

  const handleSave = async (payload) => {
    try {
      if (editing) { await updateUser(editing.id, payload); setMsg('✅ User updated'); }
      else { await createUser(payload); setMsg('✅ User created'); }
      setModalOpen(false);
      await load();
    } catch (e) { setMsg(e?.message || 'Save failed'); }
  };

  const handleDelete = async () => {
    if (!editing) return;
    try {
      await deleteUser(editing.id);
      setMsg('🗑 User deleted');
      setModalOpen(false);
      await load();
    } catch (e) { setMsg(e?.message || 'Delete failed'); }
  };

  return (
    <div className="um-scope">
      <h2 className="um-title">Employees</h2>

  {/* Search under the title */}
<div className="um-search-block">
  <div className="um-search">
    <input
      placeholder="Search employee…"
      value={q}
      onChange={(e) => setQ(e.target.value)}
    />
    {/* icon INSIDE the input, absolutely positioned by CSS */}
    <span className="icon">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="11" cy="11" r="7"></circle>
        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
      </svg>
    </span>
  </div>

  {/* Add button under search (black) */}
<button className="btn primary sm um-add" onClick={openCreate}>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{width:18,height:18}}>
    <path d="M12 5v14M5 12h14"></path>
  </svg>
  Add New User
</button>
</div>

      {msg && <div className="um-msg">{msg}</div>}

      {/* Department groups */}
      {loading ? (
        <div className="p-6">Loading…</div>
      ) : groups.length === 0 ? (
        <div className="p-6" style={{ color: '#6b7280' }}>No users</div>
      ) : (
        <div className="um-section-stack">
          {groups.map(g => (
            <section key={g.id} className="um-section">
              <div className="um-dept-pill">
                <span className="label">{g.label}</span>
                <span className="count">{g.users.length}</span>
              </div>

              {/* Bigger square cards */}
              <div className="um-grid um-grid-square">
                {g.users.map(u => (
                  <UserCard
                    key={u.id}
                    user={u}
                    designationName={designationMap.get(u.designationId)}
                    onClick={() => openEdit(u)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <UserModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
        onDelete={editing ? handleDelete : undefined}
        designations={designations}
        departments={departments}
        branches={branches}
        user={editing}
      />
    </div>
  );
}