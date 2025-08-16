// user-frontend/src/pages/permissions.jsx
import { useEffect, useMemo, useState } from 'react';
import { fetchAllPermissions } from '../api/api.js';
import '../styles/users/users.css'; // keep the same look as other UM screens

function PermissionDetailModal({ open, onClose, item }) {
  if (!open || !item) return null;

  return (
    <div className="um-modal" style={{ display: open ? 'block' : 'none' }}>
      <div className="overlay" onClick={onClose} />
      <div className="panel" style={{ maxWidth: 560 }}>
        <div className="hd">
          <div className="title">Permission Details</div>
          <div className="actions">
            <button className="um-btn-icon" onClick={onClose} title="Close">✕</button>
          </div>
        </div>
        <div className="bd">
          <div className="um-form" style={{ maxWidth: '100%' }}>
            <div className="um-field"><label className="um-label">ID</label><div>{item.id}</div></div>
            <div className="um-field"><label className="um-label">Key</label><code>{item.name}</code></div>
            <div className="um-field"><label className="um-label">Service</label><div>{item.service || '—'}</div></div>
            <div className="um-field"><label className="um-label">Description</label><div>{item.description || '—'}</div></div>
            <div className="um-field"><label className="um-label">Created</label><div>{item.createdAt ? new Date(item.createdAt).toLocaleString() : '—'}</div></div>
            <div className="um-field"><label className="um-label">Updated</label><div>{item.updatedAt ? new Date(item.updatedAt).toLocaleString() : '—'}</div></div>
          </div>
        </div>
        <div className="ft"><button className="um-save" onClick={onClose}>Close</button></div>
      </div>
    </div>
  );
}

export default function PermissionsPage() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [sel, setSel] = useState(null);

  // which services are expanded
  const [open, setOpen] = useState(() => new Set()); // collapsed by default

  useEffect(() => {
    (async () => {
      setLoading(true); setErr('');
      try {
        const data = await fetchAllPermissions();
        const list = Array.isArray(data) ? data : (data?.data || []);
        setRows(list);
      } catch (e) {
        setErr(e?.message || 'Failed to load permissions');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter(p => {
      const hay = `${p.name || ''} ${p.service || ''} ${p.description || ''}`.toLowerCase();
      return hay.includes(term);
    });
  }, [rows, q]);

  const groups = useMemo(() => {
    const map = new Map();
    for (const p of filtered) {
      const key = p.service || 'misc';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(p);
    }
    return Array.from(map.entries()).sort((a,b)=>a[0].localeCompare(b[0]));
  }, [filtered]);

  // auto-expand when searching
  useEffect(() => {
    if (q.trim()) setOpen(new Set(groups.map(([s]) => s)));
  }, [q, groups]);

  const toggle = (service) => {
    setOpen(prev => {
      const next = new Set(prev);
      if (next.has(service)) next.delete(service); else next.add(service);
      return next;
    });
  };

  const onHeaderKey = (e, service) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle(service);
    }
  };

  return (
    <div className="um-scope">
      {/* table styling + alignment fixes */}
      <style>{`
        .perm-card { border:1px solid #e5e7eb; border-radius:12px; background:#fff; }
        .perm-table { width:100%; border-collapse:collapse; table-layout:fixed; }
        .perm-table thead th,
        .perm-table tbody td { text-align:left !important; }
        .perm-table th, .perm-table td { border-bottom:1px solid #e5e7eb; padding:10px 12px; vertical-align:middle; }
        .perm-table thead th { background:#f9fafb; border-bottom:2px solid #e5e7eb; font-weight:600; }
        /* lock widths across head/body */
        .perm-table col.col-key { width:40%; }
        .perm-table col.col-desc { width:40%; }
        .perm-table col.col-created { width:20%; }
        .svc-pill { display:flex; align-items:center; gap:8px; }
        .svc-toggle { margin-left:auto; border:none; background:transparent; cursor:pointer; padding:4px; }
        .svc-toggle svg { transition: transform .2s ease; }
        .svc-toggle[aria-expanded="true"] svg { transform: rotate(180deg); }
        .um-dept-pill { cursor: pointer; }
        .um-dept-pill:focus { outline: 2px solid #111827; outline-offset: 2px; }
        .um-dept-pill[aria-expanded="true"] .svc-toggle svg { transform: rotate(180deg); }
      `}</style>

      <h2 className="um-title">Permissions</h2>

      {/* Search */}
      <div className="um-search-block">
        <div className="um-search">
          <input
            placeholder="Search permission or service…"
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
      </div>

      {err && <div className="um-msg err">{err}</div>}
      {loading ? (
        <div className="p-6">Loading…</div>
      ) : groups.length === 0 ? (
        <div className="p-6" style={{ color: '#6b7280' }}>No permissions</div>
      ) : (
        <div className="um-section-stack">
          {groups.map(([service, items]) => {
            const isOpen = open.has(service);
            return (
              <section key={service} className="um-section">
                <div
                  className="um-dept-pill"
                  role="button"
                  tabIndex={0}
                  aria-expanded={isOpen}
                  onClick={() => toggle(service)}
                  onKeyDown={(e) => onHeaderKey(e, service)}
                  title={isOpen ? 'Collapse' : 'Expand'}
                >
                  <span className="label svc-pill">
                    {service}
                    <span className="count">{items.length}</span>
                  </span>
                  <button
                    className="svc-toggle"
                    onClick={(e) => { e.stopPropagation(); toggle(service); }}
                    aria-label={isOpen ? 'Collapse' : 'Expand'}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="6 9 12 15 18 9"></polyline>
                    </svg>
                  </button>
                </div>

                {isOpen && (
                  <div className="perm-card">
                    <div className="overflow-auto">
                      <table className="perm-table">
                        {/* lock column widths */}
                        <colgroup>
                          <col className="col-key" />
                          <col className="col-desc" />
                          <col className="col-created" />
                        </colgroup>
                        <thead>
                          <tr>
                            <th>Key</th>
                            <th>Description</th>
                            <th>Created</th>
                          </tr>
                        </thead>
                        <tbody>
                          {items
                            .slice()
                            .sort((a,b)=>String(a.name).localeCompare(String(b.name)))
                            .map(p => (
                              <tr key={p.id} onClick={() => setSel(p)} style={{ cursor:'pointer' }} title="View details">
                                <td><code>{p.name}</code></td>
                                <td>{p.description || '—'}</td>
                                <td>{p.createdAt ? new Date(p.createdAt).toLocaleString() : '—'}</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <PermissionDetailModal open={!!sel} item={sel} onClose={() => setSel(null)} />
    </div>
  );
}