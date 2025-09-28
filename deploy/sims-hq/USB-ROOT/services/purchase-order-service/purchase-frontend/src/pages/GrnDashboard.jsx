// services/purchase-order-service/purchase-frontend/src/pages/GrnDashboard.jsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, Routes, Route, useLocation } from 'react-router-dom';
import GrnChecklist from './GrnChecklist.jsx';
import GrnView from './GrnView.jsx';
import { Search, PlayCircle, Eye, MoreVertical, AlertTriangle, List, Boxes } from 'lucide-react';
import StockInReceiving from './StockInReceiving.jsx';
import { listPOs, grnStart, getGrnList } from '../api.js';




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

// ---- persist po_id -> grn_id so "In-Progress" survives a full refresh ----
const GRN_MAP_KEY = 'sims.grn.poToGrn';
const grnMap = {
  load() {
    try { return JSON.parse(localStorage.getItem(GRN_MAP_KEY) || '{}') || {}; }
    catch { return {}; }
  },
  save(map) {
    try { localStorage.setItem(GRN_MAP_KEY, JSON.stringify(map)); } catch {}
  },
  set(poId, grnId) {
    if (!poId || !grnId) return;
    const map = grnMap.load();
    map[String(poId)] = grnId;
    grnMap.save(map);
  },
  remove(poId) {
    if (!poId) return;
    const map = grnMap.load();
    delete map[String(poId)];
    grnMap.save(map);
  }
};




export default function GrnDashboard() {
  const navigate = useNavigate();

  const location = useLocation();


  /* ---------- search + paging ---------- */
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const searchRef = useRef(null);

  const [page, setPage] = useState(1);
  const [size] = useState(20);

  // custom date range (filters by required_by_date)
const [dateFrom, setDateFrom] = useState('');
const [dateTo, setDateTo] = useState('');
const clearDates = () => { setDateFrom(''); setDateTo(''); setPage(1); };

// helper: apply date filter on required_by_date (inclusive)
const filterByDate = useCallback((source) => {
  if (!dateFrom && !dateTo) return source;
  return source.filter((r) => {
    const req = isoDateOnly(r.required_by_date);
    if (!req) return false;                 // skip if no date when filtering
    if (dateFrom && req < dateFrom) return false;
    if (dateTo && req > dateTo) return false;
    return true;
  });
}, [dateFrom, dateTo]);





  /* ---------- metric filters ---------- */
  const METRICS = [
    { key: 'all',       label: 'All POs' },            
    { key: 'today',     label: 'To Receive Today' },
    { key: 'tomorrow',  label: 'To Receive Tomorrow' },
    { key: 'upcoming',  label: 'Upcoming (7 days)' },
    { key: 'past',      label: 'Past (Overdue)' },
    { key: 'inprogress',label: 'In-Progress' },
    { key: 'received',  label: 'Received Today' },
    { key: 'received_all', label: 'Confirmed Receiving' },
    { key: 'cancelled', label: 'Cancelled Today' },
  ];
const [activeMetric, setActiveMetric] = useState(
  () => localStorage.getItem('sims.grn.metric') || 'today'
);
const selectMetric = (key) => {
  setActiveMetric(key);
  localStorage.setItem('sims.grn.metric', key);
  setPage(1);
};
  const [metrics, setMetrics] = useState({});

  /* ---------- data ---------- */
  const [allRows, setAllRows] = useState([]); // confirmed POs (unfiltered)
  const [rows, setRows] = useState([]);       // filtered + paginated
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [menuFor, setMenuFor] = useState(null);

    // Keep last known po_id -> grn_id to survive a reload
  const lastKnownGrnsRef = useRef({});
  useEffect(() => {
    const map = {};
    for (const r of allRows) {
      const pid = String(r.po_id ?? r.id ?? r.key ?? '');
     if (pid && r.grn_id) map[pid] = r.grn_id;
    }
   lastKnownGrnsRef.current = map;
 }, [allRows]);


  const totalPages = Math.max(1, Math.ceil((total || 0) / size));

 const loadAll = useCallback(async () => {
  setLoading(true); setError(null);
  try {
    // 1) Base PO list (confirmed only)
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
        grn_id: r.grn_id,
        received_at: r.received_at,
        cancelled_at: r.cancelled_at,
        started_at: r.started_at || r.start_time,
      }));

    // 2) Overlay coming back from Checklist / Confirm (router state)
    const overlay = (location.state && location.state.forceGrnForPo) || {};
    const mark    = (location.state && location.state.markReceivedForPo) || null;

    const withOverlay = data.map((r) => {
      const pid = String(r.po_id ?? r.id ?? r.key ?? '');
      const overlayGrn =
        (overlay && String(overlay.po_id) === pid) ? overlay.grn_id : undefined;
      const persisted = grnMap.load()[pid];
      const prevMapLocal = lastKnownGrnsRef.current || {};
      const markedReceived =
        (mark && String(mark.po_id) === pid)
          ? (mark.received_at || new Date().toISOString())
          : undefined;

      return {
        ...r,
        grn_id: overlayGrn ?? persisted ?? prevMapLocal[pid] ?? r.grn_id,
        received_at: markedReceived ?? r.received_at,
      };
    });

    // 3) Backend truth: received today + all received (this makes "received" STICK)
    const [grnTodayRes, grnAllRes] = await Promise.all([
      getGrnList({ view: 'receivedToday', page: 1, size: 1000 }),
      getGrnList({ view: 'receivedAll',  page: 1, size: 1000 }),
    ]);

    const arrToday = Array.isArray(grnTodayRes?.data) ? grnTodayRes.data : (Array.isArray(grnTodayRes) ? grnTodayRes : []);
    const arrAll   = Array.isArray(grnAllRes?.data)   ? grnAllRes.data   : (Array.isArray(grnAllRes)   ? grnAllRes   : []);

    // Set of po_ids received today (for today's bucket)
    const receivedTodayPOs = new Set(
      arrToday.filter(x => x.kind === 'GRN').map(x => String(x.po_id))
    );

    // Stable map: po_id -> { grn_id, received_at } (prefer backend timestamp)
    const receivedAllMap = new Map(
      arrAll
        .filter(x => x.kind === 'GRN')
        .map(x => [
          String(x.po_id),
          {
            grn_id: (x.grn_id ?? x.id) || null,
            // adjust field names if your API uses a different timestamp
            received_at: x.received_at || x.completed_at || x.updated_at || x.confirmed_at || null,
          }
        ])
    );

    // 4) Merge backend truth so status never falls back to "in-progress"
    const finalRows = withOverlay.map((r) => {
      const pid = String(r.po_id ?? r.id ?? r.key ?? '');
      let next = { ...r };

      if (receivedAllMap.has(pid)) {
        const info = receivedAllMap.get(pid);
        if (info.grn_id && !next.grn_id) next.grn_id = info.grn_id;
        if (!next.received_at) next.received_at = info.received_at || new Date().toISOString();
      }

      // keep "Received Today" badge if backend didn’t give a timestamp
      if (receivedTodayPOs.has(pid) && !next.received_at) {
        next.received_at = new Date().toISOString();
      }

      return next;
    });

    // 5) Commit to state
    setAllRows(finalRows);
    setPage(1);

    // If we just confirmed receiving, jump to "Received Today"
    if (mark?.po_id) {
      grnMap.remove(mark.po_id);
      setActiveMetric('received');
      localStorage.setItem('sims.grn.metric', 'received');
    }

    // 6) Cleanup local in-progress cache for received/cancelled POs
    try {
      const map = grnMap.load();
      finalRows.forEach((r) => {
        const pid = String(r.po_id ?? r.id ?? r.key ?? '');
        if (!pid) return;
        if (r.received_at || r.cancelled_at || receivedAllMap.has(pid)) {
          delete map[pid];
        }
      });
      grnMap.save(map);
    } catch {}

    // Clear one-time router state so it doesn't reapply
    if ((overlay?.po_id && overlay?.grn_id) || mark?.po_id) {
      try { navigate('/grn', { replace: true, state: {} }); } catch {}
    }
  } catch (e) {
    setAllRows([]); setRows([]); setTotal(0);
    setError(e?.message || String(e));
  } finally {
    setLoading(false);
  }
}, [location.state, navigate]);

useEffect(() => {
  // When coming back from /grn/:id/checklist -> /grn, fetch fresh data
  if (location.pathname === '/grn') loadAll();
}, [location.pathname, loadAll]);


 /* ---------- bucketing for metrics ---------- */
const bucketOf = useCallback((r) => {
  const today = todayLocalISO();
  const tomorrow = addDaysLocalISO(1);
  const in7 = addDaysLocalISO(7);
  const req = isoDateOnly(r.required_by_date);

  // Determine lifecycle status
  const st = (
    r.received_at ? 'received' :
    r.cancelled_at ? 'cancelled' :
    (r.grn_id || r.started_at) ? 'in-progress' :
    'scheduled'
  );

  // 1) If received at any time, NEVER show in "past" (overdue).
  //    Keep only "received" for the "Received Today" tile; otherwise remove from buckets.
  if (st === 'received') {
    return isoDateOnly(r.received_at) === today ? 'received' : 'other';
  }

  // 2) If cancelled today, show in "Cancelled Today"; otherwise keep out of buckets.
  if (st === 'cancelled') {
    return isoDateOnly(r.cancelled_at) === today ? 'cancelled' : 'other';
  }

  // 3) In-progress gets its own bucket
  if (st === 'in-progress') return 'inprogress';

  // 4) Only not-started/scheduled orders get time-based buckets
  if (req) {
    if (req < today) return 'past';           // <-- now excludes received/cancelled
    if (req === today) return 'today';
    if (req === tomorrow) return 'tomorrow';
    if (req > tomorrow && req <= in7) return 'upcoming';
  }

  return 'other';
}, []);

  const recomputeMetrics = useCallback((source) => {
  const counts = { today:0, tomorrow:0, upcoming:0, past:0, inprogress:0, received:0, cancelled:0, received_all:0 };
  source.forEach((r) => {
    const b = bucketOf(r);
    if (counts[b] != null) counts[b]++;
    if (r.received_at) counts.received_all++;
  });
  setMetrics({
    all_total: source.length,                 // ⬅️ NEW
    to_receive_today: counts.today,
    to_receive_tomorrow: counts.tomorrow,
    upcoming_7d: counts.upcoming,
    past_overdue: counts.past, 
    in_progress: counts.inprogress,
    received_today: counts.received,
    received_all: counts.received_all,
    cancelled_today: counts.cancelled,
  });
}, [bucketOf]);

  /* ---------- filtering (search + metric + paginate) ---------- */
const applyFilters = useCallback((source) => {
  // start with date range applied
  let list = filterByDate(source).slice();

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
  if (activeMetric !== 'all') {                         
    if (activeMetric === 'received_all') {
      list = list.filter((r) => !!r.received_at);
    } else {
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
    }
  }

  // sort + paginate (unchanged)
  list.sort((a,b)=>{
    const da = isoDateOnly(a.required_by_date) || '';
    const db = isoDateOnly(b.required_by_date) || '';
    return da.localeCompare(db);
  });
  const start = (page - 1) * size;
  const end   = start + size;
  setTotal(list.length);
  setRows(list.slice(start, end));
}, [activeMetric, bucketOf, page, size, search, filterByDate]);     

  useEffect(() => { loadAll(); }, [loadAll]);
  useEffect(() => { recomputeMetrics(allRows); }, [allRows, recomputeMetrics]);
  useEffect(() => { applyFilters(allRows); }, [allRows, applyFilters]);
  useEffect(() => { if (searchOpen) setTimeout(() => searchRef.current?.focus(), 50); }, [searchOpen]);
useEffect(() => {
  recomputeMetrics(filterByDate(allRows));
}, [allRows, recomputeMetrics, filterByDate]);
  // UX: close menus on outside click/scroll
  useEffect(() => {
    const close = () => setMenuFor(null);
    window.addEventListener('click', close);
    window.addEventListener('scroll', close, true);
    return () => { window.removeEventListener('click', close); window.removeEventListener('scroll', close, true); };
  }, []);

useEffect(() => {
  const f = location.state?.forceGrnForPo;
  if (location.pathname === '/grn' && f?.po_id && f?.grn_id) {
     setAllRows(prev =>
      prev.map(r => {
        const pid = String(r.po_id ?? r.id ?? r.key ?? '');
        return pid === String(f.po_id) ? { ...r, grn_id: f.grn_id } : r;
      })
    );
    // persist across hard refresh
    grnMap.set(f.po_id, f.grn_id);
    // optional: jump to In-Progress once
    setActiveMetric('inprogress');
    localStorage.setItem('sims.grn.metric', 'inprogress');

    // clear the state so it doesn't re-apply on next renders
    try { navigate('/grn', { replace: true, state: {} }); } catch {}
  }
}, [location.pathname, location.state, navigate]);
/*
useEffect(() => {
  const mark = location.state?.markReceivedForPo;
  if (location.pathname === '/grn' && mark?.po_id) {
    const stamp = mark.received_at || new Date().toISOString();
    setAllRows(prev =>
      prev.map(r => {
        const pid = String(r.po_id ?? r.id ?? r.key ?? '');
        return pid === String(mark.po_id) ? { ...r, received_at: stamp } : r;
      })
    );
    // clear persisted in-progress mapping now that receiving is done
    grnMap.remove(mark.po_id);
    // jump to "Received Today"
    setActiveMetric('received');
    localStorage.setItem('sims.grn.metric', 'received');
    try { navigate('/grn', { replace: true, state: {} }); } catch {}
  }
}, [location.pathname, location.state, navigate]);
*/





  /* ---------- actions ---------- */
// replace your startGrn with this
async function startGrn(row) {
  try {
       const resp = await grnStart({ po_id: row.po_id || row.id || row.key });
    const id =
      resp?.id ??
      resp?.grn_id ??
      resp?.data?.id ??
     resp?.data?.grn_id;
    if (!id) { alert('GRN id missing from /grn/start'); return; }

    // make the row show "Resume" right away
    setAllRows(prev =>
     
    prev.map(r => {
    const pidR = String(r.po_id ?? r.id ?? r.key ?? '');
    const pidRow = String(row.po_id ?? row.id ?? row.key ?? '');
    return pidR === pidRow ? { ...r, grn_id: id } : r;
  })
    );
    grnMap.set(row.po_id || row.id || row.key, id);

    navigate(`/grn/${id}/checklist`);
  } catch (e) {
    alert('Failed to start GRN: ' + (e?.message || e));
  }
}
   function resumeGrn(row) {
  const id = row.grn_id;
  if (!id) return alert('No GRN id to resume');
  navigate(`/grn/${id}/checklist`);
}
  function viewPO(row) {
    // we’ll view the GRN/PO in our GrnView page, keyed by the PO id
    navigate(`/grn/${row.po_id || row.id || row.key}/view`);
  }

  /* ---------- styles ---------- */
  const S = {
    page: { padding: 20, fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial', color: '#111827' },
    headerRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
    title: { fontSize: 28, fontWeight: 800 },
    topBar: { display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 },

    iconBox: { width: 44, height: 44, borderRadius: 8, border: '1px solid #E6E9EE', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff', cursor: 'pointer' },

toolbarBtn: {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 10,
  height: 48,                 // ⬅️ taller button
  padding: '0 16px',          // ⬅️ a bit more padding
  border: '1px solid #111827',
  borderRadius: 10,
  background: '#111827',      // ⬅️ black background
  color: '#ffffff',           // ⬅️ white text (icons inherit this)
  cursor: 'pointer',
  fontWeight: 700,
  lineHeight: 1
},
    /* metrics */
   metricsRow: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 12 },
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

    tableCard: { border: '1px solid #E6E9EE', borderRadius: 8, overflow: 'visible', background: '#fff' },
    tableWrap: { overflowX: 'auto', overflowY: 'visible' },
    table: { width: '100%', borderCollapse: 'separate', minWidth: 1000, borderSpacing: 0 },
    thead: { background: '#F3F4F6' },
    th: { padding: '12px 16px', textAlign: 'left', borderBottom: '1px solid #D7DEE8', borderRight: '1px solid #D7DEE8', fontWeight: 700, color: '#111827' },
    td: { padding: '12px 16px', borderBottom: '1px solid #E6E9EE', borderRight: '1px solid #E6E9EE' },
    actionCell: { position: 'relative', padding: '0 10px', textAlign: 'right', overflow: 'visible' },
    dotBtn: { width: 28, height: 28, borderRadius: 8, border: '1px solid #E1E6EF', background: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' },
    menu: { position: 'absolute', right: 16, bottom: 42, top: 'auto', zIndex: 1000, width: 200, background: '#fff', border: '1px solid #E6E9EE', borderRadius: 10, boxShadow: '0 10px 30px rgba(2,6,23,0.12)', padding: 6, maxHeight: 280, overflowY: 'auto' },
    menuItem: { display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '10px 10px', borderRadius: 8, border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left' },

    pager: { display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', padding: 12 },
    pagerBtn: { padding: '8px 10px', borderRadius: 6, border: '1px solid #E6E9EE', background: '#fff', cursor: 'pointer' },

    // status pill (adds orange for in-progress)
    badge: (status) => {
      const s = String(status || '').toLowerCase();
      const map = {
        confirmed:     { bg: '#ECFDF5', color: '#047857' }, // green
        'in-progress': { bg: '#FFEDD5', color: '#9A3412' }, // ORANGE
        'not-started': { bg: '#F3F4F6', color: '#374151' },
        received:      { bg: '#DBEAFE', color: '#1D4ED8' }, // blue
        cancelled:     { bg: '#FEE2E2', color: '#991B1B' }, // red
        
      };
      const c = map[s] || { bg: '#EEF2FF', color: '#4F46E5' };
      return {
        display: 'inline-block',
        padding: '6px 10px',
        borderRadius: 10,
        fontWeight: 700,
        background: c.bg,
        color: c.color
      };
    },

    // schedule tag (fixes S.whenTag is not a function)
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
    // put NOTHING above this comment inside return
  return (
    <Routes>
      {/* index = the dashboard you already built */}
      <Route
        index
        element={
          <div style={S.page}>
            <div style={S.headerRow}>
              <div style={S.title}>Goods Receiving (GRN) — Dashboard</div>
              <div style={{ display: 'flex', gap: 8 }}>
               <button type="button" className="reset" style={S.toolbarBtn} onClick={loadAll} title="Reload">
  <List size={18} /> <span>Reload</span>
</button>

<button
  type="button"
  className="reset"
  style={S.toolbarBtn}
  onClick={() => navigate('/grn/receiving')}
  title="Receiving Stock"
>
  <Boxes size={18} /> <span>Receiving Stock</span>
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

  {/* ⬇️ NEW: Required By date range */}
  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
    <input
      type="date"
      value={dateFrom}
      onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
      title="Required By: From"
      style={{ padding: '10px 12px', borderRadius: 8, border: '1px solid #E6E9EE' }}
    />
    <span>to</span>
    <input
      type="date"
      value={dateTo}
      onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
      title="Required By: To"
      style={{ padding: '10px 12px', borderRadius: 8, border: '1px solid #E6E9EE' }}
    />
    {(dateFrom || dateTo) && (
      <button style={S.pagerBtn} onClick={clearDates}>Clear</button>
    )}
  </div>

  <div style={{ flex: 1 }} />
</div>

            {/* metrics cards */}
            <div style={S.metricsRow}>
              {METRICS.map(m => {
                const count =
                  Number(metrics?.[
                    m.key === 'all'       ? 'all_total' :
                    m.key === 'today' ? 'to_receive_today' :
                    m.key === 'tomorrow' ? 'to_receive_tomorrow' :
                    m.key === 'upcoming' ? 'upcoming_7d' :
                    m.key === 'past'      ? 'past_overdue' :
                    m.key === 'inprogress' ? 'in_progress' :
                    m.key === 'received' ? 'received_today' :
                    m.key === 'received_all' ? 'received_all' :
                    m.key === 'cancelled' ? 'cancelled_today' : ''
                  ]) || 0;
                return (
                  <div
                    key={m.key}
                    style={S.metricCard(activeMetric === m.key)}
                    onClick={() => selectMetric(m.key)}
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
                      <th style={{ ...S.th, width: 160 }}>Checklist Status</th>
                      <th style={{ ...S.th, width: 140 }}>Status</th>
                      <th style={{ ...S.th, width: 200 }}>Confirmed On</th>
                      <th style={{ ...S.th, width: 64, textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
  Array.from({ length: 6 }).map((_, i) => (
    <tr key={i}>
      <td style={S.td}><div style={{ height: 14, width: 140, background: '#F3F4F6', borderRadius: 4 }} /></td>
      <td style={S.td}><div style={{ height: 14, width: 220, background: '#F3F4F6', borderRadius: 4 }} /></td>
      <td style={S.td}><div style={{ height: 14, width: 160, background: '#F3F4F6', borderRadius: 4 }} /></td>
      <td style={S.td}><div style={{ height: 14, width: 100, background: '#F3F4F6', borderRadius: 4 }} /></td>
      <td style={S.td}><div style={{ height: 14, width: 120, background: '#F3F4F6', borderRadius: 4 }} /></td> {/* Checklist Status */}
      <td style={S.td}><div style={{ height: 14, width: 100, background: '#F3F4F6', borderRadius: 4 }} /></td>
      <td style={S.td}><div style={{ height: 14, width: 140, background: '#F3F4F6', borderRadius: 4 }} /></td>
      <td style={{ ...S.td, textAlign: 'right' }}>
        <div style={{ height: 28, width: 120, marginLeft: 'auto', background: '#F3F4F6', borderRadius: 6 }} />
      </td>
    </tr>
  ))
) : rows.length === 0 ? (
  <tr>
    <td colSpan={8} style={{ padding: 32, textAlign: 'center', color: '#6B7280' }}>No records.</td>
  </tr>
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
                      
const st = r.received_at ? 'received'
  : r.cancelled_at ? 'cancelled'
  : (r.grn_id || r.started_at) ? 'in-progress'
  : 'confirmed';
const chk = r.received_at ? 'received' : ((r.grn_id || r.started_at) ? 'in-progress' : 'not-started');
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
<td style={S.td}><span style={S.badge(chk)}>{title(chk)}</span></td>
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
  <div style={S.menu} onClick={(e) => e.stopPropagation()}>
    {!r.grn_id && !r.received_at && !r.cancelled_at && (
      <button style={S.menuItem} onClick={() => startGrn(r)}>
        <PlayCircle size={16} /> Start
      </button>
    )}

    {r.grn_id && !r.received_at && !r.cancelled_at && (
      <button style={S.menuItem} onClick={() => resumeGrn(r)}>
        <PlayCircle size={16} /> Resume
      </button>
    )}

    {/* View is ALWAYS available */}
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
        }
      />

      {/* child pages that open from the menu buttons */}
       <Route path="receiving" element={<StockInReceiving />} />
      <Route path=":grnId/checklist" element={<GrnChecklist />} />
      <Route path=":poId/view" element={<GrnView />} />
    </Routes>
  );
}