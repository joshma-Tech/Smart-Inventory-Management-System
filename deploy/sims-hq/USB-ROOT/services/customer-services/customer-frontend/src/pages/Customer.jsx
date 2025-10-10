// services/.../src/pages/Customer.jsx
import React, { useEffect, useState, useCallback } from 'react';
import CustomerForm from './CustomerForm.jsx'
import {
  PlusCircle, RefreshCw, Download,
  MoreVertical, ChevronDown, ChevronUp, Image as ImageIcon, Pencil, Trash2
} from 'lucide-react';

import {
  listCustomers,
  getCustomer,          // used for lazy expand (branches/contacts)
  deleteCustomer as apiDeleteCustomer,
  customerMediaURL,
  exportCustomersCSV,
} from '../api.js';

/* ---------- styles ---------- */
const S = {
  page:   { padding: 20, fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto' },
  top:    { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 },
  title:  { fontSize: 22, fontWeight: 800, flex: 1 },
  btn:    { padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff',
            fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' },
  primary:{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#4F46E5', color: '#fff',
            fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' },

  chips:  { display:'flex', gap:8, alignItems:'center', margin:'6px 0 8px' },
  chip:   (bg, fg)=>({ display:'inline-flex', alignItems:'center', gap:8, padding:'6px 10px', borderRadius:999,
                       background:bg, color:fg, fontWeight:800, border:'1px solid #E6E9EE' }),

  toolbar:{ display: 'grid', gridTemplateColumns: 'minmax(300px, 0.7fr) minmax(180px, auto) auto', gap: 8, marginBottom: 12 },
  searchWrap:{ display: 'flex', alignItems: 'center', gap: 8, border: '1px solid #E6E9EE', borderRadius: 8, padding: '0 10px', height: 40 },
  input:  { border: 'none', outline: 'none', flex: 1, height: 36 },
  select: { height: 40, border:'1px solid #E6E9EE', borderRadius:8, padding:'0 10px', background:'#fff' },

  card:   { border: '1px solid #E6E9EE', borderRadius: 12, background: '#fff', boxShadow: '0 6px 22px rgba(2,6,23,.06)' },
  tableWrap:{ overflowX: 'auto' },
  table:  { width: '100%', minWidth: 900, borderCollapse: 'separate', borderSpacing: 0 },
  thead:  { background: '#F9FAFB' },
  th:     { padding: '12px 14px', borderBottom: '1px solid #E6E9EE', borderRight: '1px solid #E6E9EE', textAlign: 'left',
            fontWeight: 800, color: '#334155' },
  td:     { padding: '12px 14px', borderBottom: '1px solid #F3F4F6', borderRight: '1px solid #F3F4F6', verticalAlign: 'top' },
  small:  { fontSize: 12, color: '#6B7280' },

  status: (ok)=>({ display:'inline-block', padding:'2px 8px', borderRadius:999, fontSize:12, fontWeight:800,
                   background: ok ? '#ECFDF5' : '#FEE2E2', color: ok ? '#047857' : '#B91C1C', border:'1px solid #E6E9EE' }),

  logoWrap:{
    width:72, height:72,
    borderRadius:12,
    border:'1px solid #E6E9EE',
    background:'#fff',
    overflow:'hidden',
    display:'grid', placeItems:'center',
    flexShrink:0
  },
  nameCell:{ display:'flex', alignItems:'center', gap:10 },

  actionCell: { position:'relative' },
  menuBtn:    { padding:'6px 8px', borderRadius:8, border:'1px solid #E6E9EE', background:'#fff', cursor:'pointer' },
  menu:       { position:'absolute', right:10, top:40, background:'#fff', border:'1px solid #E6E9EE', borderRadius:10,
                boxShadow:'0 12px 30px rgba(2,6,23,.16)', overflow:'hidden', minWidth:140, zIndex:10 },
  menuItem:   { padding:'10px 12px', fontWeight:700, cursor:'pointer', display:'flex', alignItems:'center', gap:8 },

  pager:  { display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', padding: 12 },
  pagerBtn:{ padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff', cursor: 'pointer' },

  expandCell: { background:'#FAFAFB', borderTop:'1px solid #EEF2F7' },
  expandWrap: { display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 },
  pillList:   { display:'flex', flexDirection:'column', gap:8 },
  pill:       { display:'grid', gridTemplateColumns:'1fr auto', gap:8, alignItems:'center', padding:'10px 12px',
                background:'#EEF2F7', border:'1px solid #E7EDF6', borderRadius:9999, fontWeight:600 },
};

/* ---------- helpers ---------- */
async function downloadBlob(makeBlob, filename = 'customers.csv') {
  const blob = await makeBlob;
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
 a.remove();
  URL.revokeObjectURL(url);
}


/* ---------- util ---------- */
const pickArr = (r) => {
  if (Array.isArray(r)) return r;
  if (Array.isArray(r?.data)) return r.data;
  if (Array.isArray(r?.rows)) return r.rows;
  if (Array.isArray(r?.data?.rows)) return r.data.rows;
  return [];
};

/* ===========================================
   Customers Page (list + expand + actions)
   =========================================== */
export function CustomersList() {
  // ---- state ----
  const [q, setQ]           = useState('');
  const [status, setStatus] = useState('');
  const [rows, setRows]     = useState([]);
  const [count, setCount]   = useState(0);
  const [loading, setLoading] = useState(false);
  const [err, setErr]       = useState('');
  const [page, setPage]     = useState(1);
  const size = 25;

  const [activeCount, setActiveCount]     = useState(0);
  const [inactiveCount, setInactiveCount] = useState(0);

  const [expanded, setExpanded] = useState(()=> new Map()); // id -> true/false
  const [details, setDetails]   = useState(()=> new Map()); // id -> { branches:[], contacts:[] }
  const [menuOpenId, setMenuOpenId] = useState(null);

  const offset = (page - 1) * size;

  // ---- modal state (popup form) ----
  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState(null);

  // open handlers
  const openCreate = () => { setEditId(null); setFormOpen(true); };
  const openEdit   = (id) => { setEditId(id); setFormOpen(true); };

  // data loader
  const load = useCallback(async () => {
    setLoading(true); setErr('');
    try {
      const r = await listCustomers({ q, status, page, size });
      const arr = pickArr(r);
      setRows(arr);
      setCount(Number(r?.count ?? r?.total ?? (Array.isArray(arr) ? arr.length : 0)));
    } catch (e) {
      setErr(e?.message || 'Failed to load customers');
      setRows([]); setCount(0);
    } finally {
      setLoading(false);
    }
  }, [q, status, page, size]); // ✅ include page; no need for offset here

  // close handler (runs after load is defined)
  const closeForm  = useCallback(() => {
    setFormOpen(false);
    setEditId(null);
    load();
  }, [load]);

  // aliases used by UI
  const goToCreate = openCreate;
  const goToEdit   = openEdit;

  // totals for chips (independent of filters)
  const loadTotals = useCallback(async () => {
    try {
      const [act, ina] = await Promise.all([
        listCustomers({ status:'active', page:1, size:1 }),
        listCustomers({ status:'inactive', page:1, size:1 }),
      ]);
      setActiveCount(Number(act?.count || 0));
      setInactiveCount(Number(ina?.count || 0));
    } catch {
      setActiveCount(0); setInactiveCount(0);
    }
  }, []);

  useEffect(() => { setPage(1); }, [q, status]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadTotals(); }, [loadTotals]);

  const totalPages = Math.max(1, Math.ceil(count / size));

  const onDelete = async (row) => {
    setMenuOpenId(null);
    if (!row?.id) return;
    const ok = confirm(`Delete customer "${row.name}"?\n\nThis is only allowed if the customer has no invoices.`);
    if (!ok) return;
    try {
      await apiDeleteCustomer(row.id);
      await load();
      await loadTotals();
    } catch (e) {
      alert(e?.message || 'Delete failed (customer might have invoices).');
    }
  };

  const toggleExpand = async (row) => {
    setExpanded(m => {
      const n = new Map(m);
      const cur = !!n.get(row.id);
      n.set(row.id, !cur);
      return n;
    });
    // fetch details if opening for the first time
    if (!details.has(row.id)) {
      try {
        const r = await getCustomer(row.id, { include: 'branches,contacts' });
        const payload = r?.row || r?.data?.row || r || {};
        const branches = Array.isArray(payload.branches) ? payload.branches
                        : (Array.isArray(payload.customer_branches) ? payload.customer_branches : []);
        const contacts = Array.isArray(payload.contacts) ? payload.contacts : [];
        setDetails(m => {
          const n = new Map(m);
          n.set(row.id, { branches, contacts });
          return n;
        });
      } catch {
        setDetails(m => {
          const n = new Map(m);
          n.set(row.id, { branches: [], contacts: [] });
          return n;
        });
      }
    }
  };

  // outside click to close action menu
  useEffect(() => {
    const onDoc = () => setMenuOpenId(null);
    if (menuOpenId != null) {
      document.addEventListener('click', onDoc);
      return () => document.removeEventListener('click', onDoc);
    }
  }, [menuOpenId]);

  return (
    <div style={S.page}>
      {/* Top bar */}
      <div style={S.top}>
        <div style={S.title}>Customers</div>
        <button style={S.btn} onClick={load} title="Reload">
          <RefreshCw size={16}/> Reload
        </button>
        <button
          style={S.btn}
          onClick={() => downloadBlob(exportCustomersCSV({ q, status }), 'customers.csv')}
          title="Export CSV"
        >
          <Download size={16}/> Export
        </button>
        {/* Open popup form */}
        <button style={S.primary} onClick={goToCreate} title="Create customer">
          <PlusCircle size={16}/> New Customer
        </button>
      </div>

      {/* Totals chips */}
      <div style={S.chips}>
        <span style={S.chip('#ECFDF5', '#047857')}>Active: {activeCount}</span>
        <span style={S.chip('#FEE2E2', '#B91C1C')}>Inactive: {inactiveCount}</span>
      </div>

      {/* Filters */}
      <div style={S.toolbar}>
        <div style={S.searchWrap}>
          <svg width="16" height="16" viewBox="0 0 24 24"><path fill="#6B7280" d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5m-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14Z"/></svg>
          <input
            style={S.input}
            value={q}
            onChange={(e)=> setQ(e.target.value)}
            placeholder="Search name…"
          />
        </div>
        <select style={S.select} value={status} onChange={(e)=> setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="active">active</option>
          <option value="inactive">inactive</option>
        </select>
        <div style={{ justifySelf: 'end' }} />
      </div>

      {/* Table */}
      <div style={S.card}>
        <div style={S.tableWrap}>
          <table style={S.table}>
            <thead style={S.thead}>
              <tr>
                <th style={{ ...S.th, width: 80, textAlign:'center' }}>S.No</th>
                <th style={{ ...S.th, minWidth: 440 }}>Name</th>
                <th style={{ ...S.th, width: 220 }}>Branches</th>
                <th style={{ ...S.th, width: 120 }}>Status</th>
                <th style={{ ...S.th, width: 100, textAlign:'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 5 }).map((__, j) => (
                      <td key={j} style={S.td}>
                        <div style={{ height: 14, width: 160, background:'#F3F4F6', borderRadius:4 }} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: 24, textAlign: 'center', color: '#6B7280' }}>
                    No customers found.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => {
                  const sno = offset + idx + 1;
                  const det = details.get(r.id);
                  const open = !!expanded.get(r.id);
                  const branchesCount = Array.isArray(det?.branches) ? det.branches.length : (r.branches_count ?? r.branch_count ?? 0);
                  return (
                    <React.Fragment key={r.id}>
                      <tr>
                        <td style={{ ...S.td, textAlign:'center' }}>{sno}</td>

                        {/* Name (with small logo) */}
                        <td style={S.td}>
                          <div style={S.nameCell}>
                            <div style={S.logoWrap} title={r.customer_logo ? 'View logo' : 'No logo'}
                                 onClick={() => { if (r.customer_logo) window.open(customerMediaURL(r.customer_logo), '_blank'); }}>
                              {r.customer_logo ? (
                               <img
  src={customerMediaURL(r.customer_logo)}
  alt={r.name || r.code}
  style={{ width:'100%', height:'100%', objectFit:'contain', background:'#fff', padding:6 }}
/>
                              ) : <ImageIcon size={16} />}
                            </div>
                            <div>
                              <div style={{ fontWeight:900, fontSize:16 }}>{r.name}</div>
                              <div style={{ ...S.small, marginTop:2 }}>ID: {r.id}</div>
                            </div>
                          </div>
                        </td>

                        {/* Branches (toggle dropdown) */}
                        <td style={S.td}>
                          <button
                            style={S.btn}
                            onClick={() => toggleExpand(r)}
                            title="Show branches & contacts"
                          >
                            {open ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}
                            {open ? 'Hide details' : 'Show details'}
                            {typeof branchesCount === 'number' ? ` · ${branchesCount}` : ''}
                          </button>
                        </td>

                        {/* Status */}
                        <td style={S.td}>
                          <span style={S.status(r.status === 'active')}>
                            {r.status === 'active' ? 'active' : 'inactive'}
                          </span>
                        </td>

                        {/* Actions (3-dots menu) */}
                        <td style={{ ...S.td, ...S.actionCell, textAlign:'right' }}>
                          <button
                            style={S.menuBtn}
                            onClick={(e) => { e.stopPropagation(); setMenuOpenId(menuOpenId === r.id ? null : r.id); }}
                            title="Actions"
                          >
                            <MoreVertical size={16}/>
                          </button>
                          {menuOpenId === r.id && (
                            <div style={S.menu} onClick={e=>e.stopPropagation()}>
                              {/* Open popup edit form */}
                              <div style={S.menuItem} onClick={() => openEdit(r.id)}>
                                <Pencil size={16}/> Edit
                              </div>
                              <div
                                style={{ ...S.menuItem, color:'#B91C1C' }}
                                onClick={() => onDelete(r)}
                                title="Allowed only if the customer has no invoices"
                              >
                                <Trash2 size={16}/> Delete
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>

                      {/* Expand row */}
                      {open && (
                        <tr>
                          <td colSpan={5} style={{ ...S.td, ...S.expandCell }}>
                            <div style={S.expandWrap}>
                              {/* Branches */}
                              <div>
                                <div style={{ fontWeight:900, marginBottom:8 }}>Branches</div>
                                <div style={S.pillList}>
                                  {(det?.branches ?? []).length === 0 ? (
                                    <div style={{ ...S.small }}>No branches found.</div>
                                  ) : det.branches.map(b => (
                                    <div key={b.id} style={S.pill} title={b.name || b.branch_code}>
                                      <div className="truncate">
                                        <strong>{b.name || `Branch #${b.id}`}</strong>
                                        {b.branch_code ? <span style={{ ...S.small, marginLeft:8 }}>({b.branch_code})</span> : null}
                                      </div>
                                      <div style={{ ...S.small, justifySelf:'end' }}>
                                        {String(b.status || 'active')}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              {/* Contacts */}
                              <div>
                                <div style={{ fontWeight:900, marginBottom:8 }}>Contacts</div>
                                <div style={S.pillList}>
                                  {(det?.contacts ?? []).length === 0 ? (
                                    <div style={{ ...S.small }}>No contacts found.</div>
                                  ) : det.contacts.map(c => (
                                    <div key={c.id} style={S.pill} title={c.email || c.phone || ''}>
                                      <div className="truncate">
                                        <strong>{c.name || `Contact #${c.id}`}</strong>
                                        {c.role ? <span style={{ ...S.small, marginLeft:8 }}>· {c.role}</span> : null}
                                      </div>
                                      <div style={{ ...S.small, justifySelf:'end' }}>
                                        {c.phone || c.email || '—'}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* pager */}
        <div style={S.pager}>
          <button
            style={S.pagerBtn}
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page <= 1 || loading}
          >
            Prev
          </button>
          <div>Page {page} of {totalPages} · {count} total</div>
          <button
            style={S.pagerBtn}
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages || loading}
          >
            Next
          </button>
        </div>
      </div>

      {err && <div style={{ marginTop: 10, color:'#B91C1C' }}>{err}</div>}

      {/* Modal (popup form) */}
      {formOpen && (
        <>
          {/* Backdrop */}
          <div
            style={{
              position:'fixed', inset:0, background:'rgba(15,23,42,.45)',
              backdropFilter:'blur(2px)', zIndex: 50
            }}
            onClick={closeForm}
          />
          {/* Card */}
          <div
            style={{
              position:'fixed', inset:0, display:'grid', placeItems:'center', zIndex: 51
            }}
          >
            <div
              style={{
                width:'min(1100px, 96vw)', maxHeight:'92vh', overflow:'auto',
                background:'#fff', borderRadius:16, boxShadow:'0 24px 60px rgba(2,6,23,.35)',
                border:'1px solid #E6E9EE'
              }}
            >
              <CustomerForm customerId={editId} embedded onClose={closeForm} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function Customer() {
  return <CustomersList />;
}