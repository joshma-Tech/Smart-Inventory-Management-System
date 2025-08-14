import { useEffect, useState } from 'react';
import {
  fetchUsers,
  createUser,
  updateUser,
  deleteUser,
  fetchDesignations,
  createDesignation,
  updateDesignation,
  disableDesignation,
} from '../api/api.js';

import UserForm from '../components/users/UserForm.jsx';
import UserTable from '../components/users/USerTable.jsx';

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [mode, setMode] = useState('create'); // 'create' | 'edit'
  const [editing, setEditing] = useState(null);

  // load users + designations
  const load = async () => {
    setLoading(true);
    setMsg('');
    try {
      const [u, d] = await Promise.all([fetchUsers(), fetchDesignations()]);
      setUsers(Array.isArray(u) ? u : []);
      setDesignations(Array.isArray(d) ? d : []);
    } catch (e) {
      setMsg(e?.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onCreate = () => {
    setMode('create');
    setEditing(null);
    setShowForm(true);
  };

  const onEdit = (user) => {
    setMode('edit');
    setEditing(user);
    setShowForm(true);
  };

  const handleSubmit = async (payload) => {
    try {
      if (mode === 'create') {
        await createUser(payload);
        setMsg('✅ User created');
      } else {
        await updateUser(editing.id, payload);
        setMsg('✅ User updated');
      }
      setShowForm(false);
      await load();
    } catch (e) {
      setMsg(e?.message || 'Action failed');
    }
  };

  const onDelete = async (id) => {
    if (!confirm('Delete this user?')) return;
    try {
      await deleteUser(id);
      setMsg('🗑️ User deleted');
      await load();
    } catch (e) {
      setMsg(e?.message || 'Delete failed');
    }
  };

  // quick designation admin (optional)
  const [newDesig, setNewDesig] = useState('');
  const addDesig = async () => {
    if (!newDesig.trim()) return;
    try {
      await createDesignation({ name: newDesig.trim() });
      setNewDesig('');
      await load();
    } catch (e) {
      setMsg(e?.message || 'Failed to create designation');
    }
  };

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Users</h2>
        <button className="px-3 py-2 rounded bg-black text-white" onClick={onCreate}>
          + New User
        </button>
      </header>

      {msg && <div className="text-sm text-green-700">{msg}</div>}

      {loading ? (
        <div>Loading…</div>
      ) : (
        <UserTable users={users} onEdit={onEdit} onDelete={onDelete} />
      )}

      {showForm && (
        <UserForm
          mode={mode}
          initial={editing}
          designations={designations}
          onSubmit={handleSubmit}
          onCancel={() => setShowForm(false)}
        />
      )}

      {/* Optional: mini designation manager */}
      <section className="mt-8 p-4 bg-white border rounded-xl">
        <h3 className="font-semibold mb-2">Designations</h3>
        <div className="flex gap-2">
          <input
            className="border rounded px-3 py-2"
            placeholder="New designation name"
            value={newDesig}
            onChange={(e) => setNewDesig(e.target.value)}
          />
          <button className="px-3 py-2 border rounded" onClick={addDesig}>
            Add
          </button>
        </div>

        <ul className="mt-3 list-disc pl-5">
          {designations.map((d) => (
            <li key={d.id} className="flex items-center gap-2">
              <span>{d.name}</span>
              <button
                className="text-xs px-2 py-1 border rounded"
                onClick={async () => {
                  const name = prompt('Rename designation', d.name);
                  if (!name) return;
                  try {
                    await updateDesignation(d.id, { name });
                    await load();
                  } catch (e) {
                    setMsg(e?.message || 'Update failed');
                  }
                }}
              >
                Rename
              </button>
              <button
                className="text-xs px-2 py-1 border rounded text-red-600"
                onClick={async () => {
                  if (!confirm('Disable this designation?')) return;
                  try {
                    await disableDesignation(d.id, {});
                    await load();
                  } catch (e) {
                    setMsg(e?.message || 'Disable failed');
                  }
                }}
              >
                Disable
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}