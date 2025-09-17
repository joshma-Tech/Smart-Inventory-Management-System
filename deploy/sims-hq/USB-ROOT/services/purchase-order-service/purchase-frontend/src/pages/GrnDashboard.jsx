// services/purchase-order-service/purchase-frontend/src/pages/GrnDashboard.jsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, PlayCircle, Eye, MoreVertical, AlertTriangle, List } from 'lucide-react';
import { listPOs } from '../api.js';

/* ---------- tiny fetch wrapper to your API gateway ---------- */
const API = (path, opts) =>
  fetch(`/api/purchase${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(opts?.headers || {}) },
    ...opts,
  }).then(async (r) => {
    if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
    const ct = r.headers.get('content-type') || '';
    return ct.includes('application/json') ? r.json() : r.text();
  });

/* ---------- small utils ---------- */
const fmtDateTime = (d) => {
  if (!d) return '—';
  const s = String(d);
  const dt = s.length === 10 ? new Date(`${s}T00:00:00`) : new Date(s);
  if (isNaN(dt)) return '—';
  const date = dt.toLocaleDateString();
  const time = s.length === 10 ? '' : ' ' + dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return `${date}${time}`;
};
const title = (s) => String(s || '').replace(/\b\w/g, (m) => m.toUpperCase());

const isoDateOnly = (d) => {
  if (!d) return '';
  try {
    const s = String(d).trim();

    // YYYY-MM-DD
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) {
      const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])); // local date
      const y = dt.getFullYear();
      const mo = String(dt.getMonth() + 1).padStart(2, '0');
      const day = String(dt.getDate()).padStart(2, '0');
      return `${y}-${mo}-${day}`;
    }

    // DD/MM/YYYY
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) {
      const dt = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
      const y = dt.getFullYear();
      const mo = String(dt.getMonth() + 1).padStart(2, '0');
      const day = String(dt.getDate()).padStart(2, '0');
      return `${y}-${mo}-${day}`;
    }

    // Fallback
    const dt = new Date(s);
    if (!isNaN(dt)) {
      const y = dt.getFullYear();
      const mo = String(dt.getMonth() + 1).padStart(2, '0');
      const day = String(dt.getDate()).padStart(2, '0');
      return `${y}-${mo}-${day}`;
    }
    return '';
  } catch {
    return '';
  }
};
const todayLocalISO = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};
const addDaysLocalISO = (n) => {
  const dt = new Date();
  dt.setDate(dt.getDate() + n);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function GrnDashboard() {
  const navigate = useNavigate();

  /* ---------- search + paging ---------- */
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const searchRef = useRef(null);

  const [page, setPage] = useState(1);
  const [size] = useState(20);

  /* ---------- metric filters ---------- */
  const METRICS = [
    { key: 'today',     label: 'To Receive Today' },
    { key: 'tomorrow',  label: 'To Receive Tomorrow' },
    { key: 'upcoming',  label: 'Upcoming (7 days)' },
    { key: 'past',      label: 'Past (Overdue)' },
    { key: 'inprogress',label: 'In-Progress' },
    { key: 'received',  label: 'Received Today' },
    { key: 'cancelled', label: 'Cancelled Today' },
  ];
  const [activeMetric, setActiveMetric] = useState('today');
  const [metrics, setMetrics] = useState({});

  /* ---------- data ---------- */
  const [allRows, setAllRows] = useState([]); // confirmed POs (unfiltered)
  const [rows, setRows] = useState([]);       // filtered + paginated
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [menuFor, setMenuFor] = useState(null);

  const totalPages = Math.max(1, Math.ceil((total || 0) / size));

  /* ---------- load only CONFIRMED POs (no date filters) ---------- */
  const loadAll = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await listPOs({ page: 1, size: 1000, status: 'confirmed' });
      const raw = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);

      const data = raw
        .filter(r => String(r.status || '').toLowerCase() === 'confirmed')
        .map((r) => ({
          ...r,
          key: r.key || r.id || r.po_id,
          po_id: r.po_id || r.id, // GRN endpoints expect `po_id`
          status: 'confirmed',
          po_number_code: r.po_number_code || r.po_number || r.po_code || r.local_purchase_po_number || null,
          supplier_name: r.supplier_name || r.party_name || r.supplier || null,
          confirmed_at: r.confirmed_at || null,
          required_by_date: r.required_by_date || r.required_by || r.required_date || r.valid_till || r.po_date || null,
          // optional fields that may exist from backend; used for metrics:
          grn_id: r.grn_id,
          received_at: r.received_at,
          cancelled_at: r.cancelled_at,
          started_at: r.started_at || r.start_time,
        }));

      setAllRows(data);
      setPage(1);
    } catch (e) {
      setAllRows([]); setRows([]); setTotal(0);
      setError(e?.message || String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  /* ---------- bucketing for metrics ---------- */
  const bucketOf = useCallback((r) => {
    const today = todayLocalISO();
    const tomorrow = addDaysLocalISO(1);
    const in7 = addDaysLocalISO(7);
    const req = isoDateOnly(r.required_by_date);
    const st = (r.received_at ? 'received'
      : r.cancelled_at ? 'cancelled'
      : r.grn_id ? 'in-progress'
      : 'scheduled');

    if (st === 'in-progress') return 'inprogress';
    if (st === 'received'  && isoDateOnly(r.received_at)  === today) return 'received';
    if (st === 'cancelled' && isoDateOnly(r.cancelled_at) === today) return 'cancelled';

    if (req && req < today) return 'past';
    if (req === today) return 'today';
    if (req === tomorrow) return 'tomorrow';
    if (req > tomorrow && req <= in7) return 'upcoming';
    return 'other';
  }, []);

  const recomputeMetrics = useCallback((source) => {
    const counts = { today:0, tomorrow:0, upcoming:0, past:0, inprogress:0, received:0, cancelled:0 };
    source.forEach((r)=>{ const b = bucketOf(r); if (counts[b] != null) counts[b]++; });
    setMetrics({
      to_receive_today: counts.today,
      to_receive_tomorrow: counts.tomorrow,
      upcoming_7d: counts.upcoming,
      past_overdue: counts.past, 
      in_progress: counts.inprogress,
      received_today: counts.received,
      cancelled_today: counts.cancelled,
    });
  }, [bucketOf]);

  /* ---------- filtering (search + metric + paginate) ---------- */
  const applyFilters = useCallback((source) => {
    let list = source.slice();

    // text search
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((r) => {
        const fields = [
          r.po_number_code,
          r.local_purchase_po_number,
          r.po_number,
          r.po_code,
          r.supplier_name || r.supplier || r.party_name,
          r.vehicle_no || ''
        ].map((x) => String(x || '').toLowerCase());
        return fields.some((f) => f.includes(q));
      });
    }

    // metric filter
    list = list.filter((r) => {
      const b = bucketOf(r);
      return (
        (activeMetric==='today'     && b==='today')     ||
        (activeMetric==='tomorrow'  && b==='tomorrow')  ||
        (activeMetric==='upcoming'  && b==='upcoming')  ||
        (activeMetric==='past'      && b==='past')      || 
        (activeMetric==='inprogress'&& b==='inprogress')||
        (activeMetric==='received'  && b==='received')  ||
        (activeMetric==='cancelled' && b==='cancelled')
      );
    });

    // sort by required_by_date asc for nicer view
    list.sort((a,b)=>{
      const da = isoDateOnly(a.required_by_date) || '';
      const db = isoDateOnly(b.required_by_date) || '';
      return da.localeCompare(db);
    });

    // paginate
    const start = (page - 1) * size;
    const end   = start + size;

    setTotal(list.length);
    setRows(list.slice(start, end));
  }, [activeMetric, bucketOf, page, size, search]);

  useEffect(() => { loadAll(); }, [loadAll]);
  useEffect(() => { recomputeMetrics(allRows); }, [allRows, recomputeMetrics]);
  useEffect(() => { applyFilters(allRows); }, [allRows, applyFilters]);
  useEffect(() => { if (searchOpen) setTimeout(() => searchRef.current?.focus(), 50); }, [searchOpen]);

  // UX: close menus on outside click/scroll
  useEffect(() => {
    const close = () => setMenuFor(null);
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    return () => { window.removeEventListener('click', close); window.removeEventListener('scroll', close, true); };
  }, []);

  /* ---------- actions ---------- */
  async function startGrn(row) {
    try {
      const body = { po_id: row.po_id || row.id || row.key };
      const res = await API('/grn/start', { method: 'POST', body: JSON.stringify(body) });
      const grn = res?.data || res;
      navigate(`/grn/${grn?.id}`);
    } catch (e) {
      alert('Failed to start GRN: ' + (e?.message || e));
    }
  }

  function viewPO(row) {
    navigate(`/purchase/orders/${row.po_id || row.id || row.key}`);
  }

  /* ---------- styles ---------- */
  const S = {
    page: { padding: 20, fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial', color: '#111827' },
    headerRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
    title: { fontSize: 28, fontWeight: 800 },
    topBar: { display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 },

    iconBox: { width: 44, height: 44, borderRadius: 8, border: '1px solid #E6E9EE', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff', cursor: 'pointer' },

    /* metrics */
    metricsRow: { display: 'grid', gridTemplateColumns: 'repeat(7, minmax(160px, 1fr))', gap: 10, marginBottom: 12 },
    metricCard: (active) => ({
      border: '1px solid #E6E9EE',
      borderRadius: 12,
      padding: 12,
      background: active ? '#EEF2FF' : '#fff',
      cursor: 'pointer',
      display: 'grid',
      gridTemplateColumns: '1fr auto',
      alignItems: 'center'
    }),
    metricTitle: { fontWeight: 700, fontSize: 13, color: '#374151' },
    metricCount: { fontWeight: 800, fontSize: 18 },

    tableCard: { border: '1px solid #E6E9EE', borderRadius: 8, overflow: 'hidden', background: '#fff' },
    tableWrap: { overflowX: 'auto' },
    table: { width: '100%', borderCollapse: 'separate', minWidth: 1000, borderSpacing: 0 },
    thead: { background: '#F3F4F6' },
    th: { padding: '12px 16px', textAlign: 'left', borderBottom: '1px solid #D7DEE8', borderRight: '1px solid #D7DEE8', fontWeight: 700, color: '#111827' },
    td: { padding: '12px 16px', borderBottom: '1px solid #E6E9EE', borderRight: '1px solid #E6E9EE' },
    actionCell: { position: 'relative', padding: '0 10px', textAlign: 'right' },
    dotBtn: { width: 28, height: 28, borderRadius: 8, border: '1px solid #E1E6EF', background: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' },
    menu: { position: 'absolute', right: 16, top: 42, zIndex: 10, width: 200, background: '#fff', border: '1px solid #E6E9EE', borderRadius: 10, boxShadow: '0 10px 30px rgba(2,6,23,0.12)', padding: 6 },
    menuItem: { display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '10px 10px', borderRadius: 8, border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left' },

    pager: { display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', padding: 12 },
    pagerBtn: { padding: '8px 10px', borderRadius: 6, border: '1px solid #E6E9EE', background: '#fff', cursor: 'pointer' },

    badge: (status) => {
      const s = String(status || '').toLowerCase();
      const map = {
        confirmed:  { bg: '#ECFDF5', color: '#047857' },
      };
      const c = map[s] || { bg: '#EEF2FF', color: '#4F46E5' };
      return { display: 'inline-block', padding: '6px 10px', borderRadius: 10, fontWeight: 700, background: c.bg, color: c.color };
    },
    whenTag: (kind) => {
      const k = String(kind || '').toLowerCase();
      const map = {
        upcoming: { bg: '#FEF3C7', color: '#92400E' }, // yellow
        today:    { bg: '#D1FAE5', color: '#065F46' }, // green
        past:     { bg: '#FEE2E2', color: '#991B1B' }, // red
      };
      const c = map[k] || { bg: '#EEF2FF', color: '#4F46E5' };
      return {
        display: 'inline-block',
        padding: '6px 10px',
        borderRadius: 10,
        fontWeight: 700,
        backgroundColor: c.bg,
        color: c.color,
      };
    },
  };

  /* ---------- render ---------- */
  return (
    <div style={S.page}>
      <div style={S.headerRow}>
        <div style={S.title}>Goods Receiving (GRN) — Dashboard</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="reset" style={{ ...S.iconBox, width: 100 }} onClick={loadAll} title="Reload">
            <List size={16} /> Reload
          </button>
        </div>
      </div>

      {/* top bar */}
      <div style={S.topBar}>
        <div style={S.iconBox} title="Search" onClick={() => setSearchOpen(s => !s)}>
          <Search size={18} color="#6B7280" />
        </div>
        {searchOpen && (
          <div style={{ minWidth: 420 }}>
            <input
              ref={searchRef}
              placeholder="Search PO # / Supplier / Vehicle…"
              value={search}
              onChange={(e)=>{ setSearch(e.target.value); setPage(1); }}
              style={{ width: 420, padding: '10px 12px', borderRadius: 8, border: '1px solid #E6E9EE' }}
            />
          </div>
        )}
        <div style={{ flex: 1 }} />
      </div>

      {/* metrics cards */}
      <div style={S.metricsRow}>
        {METRICS.map(m => {
          const count =
            Number(metrics?.[
              m.key === 'today' ? 'to_receive_today' :
              m.key === 'tomorrow' ? 'to_receive_tomorrow' :
              m.key === 'upcoming' ? 'upcoming_7d' :
              m.key === 'past'      ? 'past_overdue':
              m.key === 'inprogress' ? 'in_progress' :
              m.key === 'received' ? 'received_today' :
              m.key === 'cancelled' ? 'cancelled_today' : ''
            ]) || 0;
          return (
            <div
              key={m.key}
              style={S.metricCard(activeMetric === m.key)}
              onClick={()=>{ setActiveMetric(m.key); setPage(1); applyFilters(allRows); }}
            >
              <div>
                <div style={S.metricTitle}>{m.label}</div>
                <div style={S.metricCount}>{loading ? '…' : count}</div>
              </div>
              <div>{/* right adornment empty for now */}</div>
            </div>
          );
        })}
      </div>

      {/* table */}
      <div style={S.tableCard}>
        <div style={S.tableWrap}>
          <table style={S.table}>
            <thead style={S.thead}>
              <tr>
                <th style={{ ...S.th, width: 200 }}>PO #</th>
                <th style={{ ...S.th, minWidth: 220 }}>Supplier</th>
                <th style={{ ...S.th, width: 160 }}>Required By</th>
                <th style={{ ...S.th, width: 140 }}>Schedule</th>
                <th style={{ ...S.th, width: 140 }}>Status</th>
                <th style={{ ...S.th, width: 200 }}>Confirmed On</th>
                <th style={{ ...S.th, width: 64, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_,i)=>(
                  <tr key={i}>
                    <td style={S.td}><div style={{ height: 14, width: 140, background: '#F3F4F6', borderRadius: 4 }} /></td>
                    <td style={S.td}><div style={{ height: 14, width: 220, background: '#F3F4F6', borderRadius: 4 }} /></td>
                    <td style={S.td}><div style={{ height: 14, width: 160, background: '#F3F4F6', borderRadius: 4 }} /></td>
                    <td style={S.td}><div style={{ height: 14, width: 100, background: '#F3F4F6', borderRadius: 4 }} /></td>
                    <td style={S.td}><div style={{ height: 14, width: 100, background: '#F3F4F6', borderRadius: 4 }} /></td>
                    <td style={S.td}><div style={{ height: 14, width: 140, background: '#F3F4F6', borderRadius: 4 }} /></td>
                    <td style={{ ...S.td, textAlign: 'right' }}><div style={{ height: 28, width: 120, marginLeft: 'auto', background: '#F3F4F6', borderRadius: 6 }} /></td>
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} style={{ padding: 32, textAlign: 'center', color: '#6B7280' }}>No records.</td></tr>
              ) : rows.map((r) => {
                const key = r.key || r.id || r.po_id;
                const poNo =
                  r.po_number_code ||
                  r.local_purchase_po_number ||
                  r.po_number ||
                  r.po_code ||
                  '—';

                const supplier = r.supplier_name || r.supplier || r.party_name || '—';
                const confirmedOn = r.confirmed_at || null;
                const requiredBy = r.required_by_date || null;
                const st = 'confirmed';
                const todayIso = todayLocalISO();
                const reqIso = isoDateOnly(requiredBy);
                let whenLabel = '';
                let whenKind = '';
                if (reqIso) {
                  if (reqIso < todayIso) { whenLabel = 'Past'; whenKind = 'past'; }
                  else if (reqIso > todayIso) { whenLabel = 'Upcoming'; whenKind = 'upcoming'; }
                  else { whenLabel = 'Due Today'; whenKind = 'today'; }
                }

                return (
                  <tr key={key}>
                    <td style={S.td}>{poNo}</td>
                    <td style={S.td}>{supplier}</td>
                    <td style={S.td}>{fmtDateTime(requiredBy)}</td>
                    <td style={S.td}>{whenLabel ? <span style={S.whenTag(whenKind)}>{whenLabel}</span> : '—'}</td>
                    <td style={S.td}><span style={S.badge(st)}>{title(st)}</span></td>
                    <td style={S.td}>{fmtDateTime(confirmedOn)}</td>
                    <td style={{ ...S.actionCell }}>
                      <button
                        type="button"
                        style={S.dotBtn}
                        onClick={(e) => { e.stopPropagation(); setMenuFor(menuFor === key ? null : key); }}
                        aria-label="Actions"
                      >
                        <MoreVertical size={18} color="#6B7280" />
                      </button>

                      {menuFor === key && (
                        <div style={S.menu} onClick={(e)=>e.stopPropagation()}>
                          <button style={S.menuItem} onClick={() => startGrn(r)}>
                            <PlayCircle size={16} /> Start
                          </button>
                          <button style={S.menuItem} onClick={() => viewPO(r)}>
                            <Eye size={16} /> View
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* pager */}
        <div style={S.pager}>
          <button style={S.pagerBtn} onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>Prev</button>
          <div>Page {page} of {totalPages}</div>
          <button style={S.pagerBtn} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Next</button>
        </div>
      </div>

      {error && (
        <div style={{ marginTop: 10, color: '#B91C1C', display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={16}/> {error}
        </div>
      )}
    </div>
  );
}