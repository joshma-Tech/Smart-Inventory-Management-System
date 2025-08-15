// src/pages/user-dashboard.jsx
import { useEffect, useMemo, useState } from 'react';
import {
  fetchUsers,
  fetchDesignations,
  createUser,
  updateUser,
} from '../api/api.js';

import '../styles/users/users.css';              // 👈 scoped styles
import UserCard from '../components/users/UserCard.jsx';
import UserDrawer from '../components/users/UserDrawer.jsx';

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const [q, setQ] = useState('');
  const [activeDept, setActiveDept] = useState('all');  // ← department-based chips

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState(null); // null => create

  const load = async () => {
    setLoading(true);
    setMsg('');
    try {
      const [u, d] = await Promise.all([fetchUsers(), fetchDesignations()]);
      setUsers(Array.isArray(u) ? u : (u?.data || []));
      setDesignations(Array.isArray(d) ? d : (d?.data || []));
    } catch (e) {
      setMsg(e?.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // counts by departmentId (fallback to "none")
  const countsByDept = useMemo(() => {
    const m = new Map();
    for (const u of users) {
      const k = u.departmentId ?? 'none';
      m.set(k, (m.get(k) || 0) + 1);
    }
    return m;
  }, [users]);

  // Build chips list
  const chips = useMemo(() => {
    const allChip = { id: 'all', label: 'All', count: users.length };
    const deptIds = [...countsByDept.keys()].filter(k => k !== 'none');
    const deptChips = deptIds.map(id => ({
      id,
      label: `Dept #${id}`,
      count: countsByDept.get(id) || 0
    }));
    // users with no departmentId (optional)
    const noneCount = countsByDept.get('none') || 0;
    const noneChip = noneCount ? [{ id: 'none', label: 'Unassigned', count: noneCount }] : [];
    return [allChip, ...deptChips, ...noneChip];
  }, [countsByDept, users.length]);

  const filteredUsers = useMemo(() => {
    const term = q.trim().toLowerCase();
    return users
      .filter(u => activeDept === 'all' || (activeDept === 'none' ? !u.departmentId : u.departmentId === activeDept))
      .filter(u => {
        if (!term) return true;
        const name = `${u.firstName || ''} ${u.lastName || ''} ${u.username || ''}`.toLowerCase();
        return name.includes(term);
      });
  }, [users, q, activeDept]);

  const openCreate = () => { setEditing(null); setDrawerOpen(true); };
  const openEdit = (u) => { setEditing(u); setDrawerOpen(true); };

  const handleSave = async (payload) => {
    try {
      if (editing) {
        await updateUser(editing.id, payload);
        setMsg('✅ User updated');
      } else {
        await createUser(payload);
        setMsg('✅ User created');
      }
      setDrawerOpen(false);
      await load();
    } catch (e) {
      setMsg(e?.message || 'Save failed');
    }
  };

  return (
    <div className="um-scope">
      {/* Toolbar */}
      <div className="um-toolbar">
        <h2 className="text-2xl font-semibold">Users</h2>
        <div className="flex gap-2">
          <div className="um-search">
            <input
              placeholder="Search name/username…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <span className="icon">🔎</span>
          </div>
          <button className="px-3 py-2 rounded bg-black text-white" onClick={openCreate}>
            + Add
          </button>
        </div>
      </div>

      {/* Chips (by department) */}
      <div className="um-chips">
        {chips.map(ch => (
          <button
            key={ch.id}
            onClick={() => setActiveDept(ch.id)}
            className={['um-chip', activeDept === ch.id ? 'is-active' : ''].join(' ')}
          >
            {ch.label} <span className="opacity-60 ml-1">({ch.count})</span>
          </button>
        ))}
      </div>

      {/* Messages */}
      {msg && <div className="um-msg">{msg}</div>}

      {/* Grid */}
      {loading ? (
        <div className="p-6">Loading…</div>
      ) : filteredUsers.length === 0 ? (
        <div className="p-6 text-gray-500">No users</div>
      ) : (
        <div className="um-grid">
          {filteredUsers.map(u => (
            <UserCard key={u.id} user={u} onClick={() => openEdit(u)} />
          ))}
        </div>
      )}

      {/* Drawer form */}
      <UserDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSave={handleSave}
        designations={designations}
        user={editing}
      />
    </div>
  );
}