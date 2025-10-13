// services/inventory-services/inventory-frontend/src/pages/InventoryLedger.jsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RefreshCw, Download, Filter, Search,
  ChevronLeft, ChevronRight, ChevronDown, ChevronRight as CaretRight, ExternalLink
} from 'lucide-react';
import {
  listLedgerEntries, getLedgerStats, exportLedgerCSV,
  getProduct, listVariants, getBreadcrumbs,
  getReceiving, getSupplier, inventoryMediaURL
, listProducts
} from '../api.js';

const S = {
  page:  { padding: 20, fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto' },
  top:   { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 },
  title: { fontSize: 22, fontWeight: 800, flex: 1 },
  btn:   { padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff', fontWeight: 700, display:'inline-flex', alignItems:'center', gap:8, cursor:'pointer' },

toolbar: { display:'grid', gridTemplateColumns:'minmax(560px,3fr) 140px 140px auto', gap: 12, marginBottom: 0, alignItems:'center' },

searchWrap:{ display:'flex', alignItems:'center', gap:8, border:'1px solid #CBD5E1', borderRadius:12, padding:'0 14px', height:52, background:'#F8FAFC' },
input:{ border:'none', outline:'none', flex:1, height:48, background:'transparent' },

  chipRow:{ display:'flex', flexWrap:'wrap', gap:6 },
  chip:(bg='#EEF2FF', fg='#3730A3', active=false)=>({
    display:'inline-flex', alignItems:'center', gap:6, padding:'4px 10px', borderRadius:999,
    border:`1px solid ${active ? fg : '#E6E9EE'}`, background: active ? bg : '#fff', color: active ? fg : '#374151',
    fontSize:12, fontWeight:800, cursor:'pointer'
  }),

  card:{ border:'1px solid #E6E9EE', borderRadius:12, background:'#fff', boxShadow:'0 6px 22px rgba(2,6,23,.06)' },
  kpiGrid:{ display:'grid', gridTemplateColumns:'repeat(5, minmax(140px, 1fr))', gap:12, padding:12 },
  kpi:{ border:'1px solid #E5E7EB', borderRadius:12, padding:14, background:'#FFFFFF' },
  kpiLabel:{ fontSize:12, color:'#6B7280' },
  kpiValue:{ fontWeight:900, fontSize:18, marginTop:4 },

  tableWrap:{ overflowX:'auto' },
  table:{ width:'100%', minWidth:980, borderCollapse:'separate', borderSpacing:0 },
  thead:{ background:'#F9FAFB' },
  th:{ padding:'10px 12px', borderBottom:'1px solid #E6E9EE', borderRight:'1px solid #E6E9EE', textAlign:'left', fontWeight:800, color:'#334155', whiteSpace:'nowrap' },
  td:{ padding:'10px 12px', borderBottom:'1px solid #F3F4F6', borderRight:'1px solid #F3F4F6', verticalAlign:'top' },
  tdNum:{ padding:'10px 12px', borderBottom:'1px solid #F3F4F6', borderRight:'1px solid #F3F4F6', textAlign:'right' },

  rowBtn:{ display:'inline-flex', alignItems:'center', gap:6, cursor:'pointer', color:'#111827' },
  small:{ fontSize:12, color:'#6B7280' },

  pager:{ display:'flex', gap:8, alignItems:'center', justifyContent:'center', padding:12 },
  pagerBtn:{ padding:'8px 10px', borderRadius:8, border:'1px solid #E6E9EE', background:'#fff', cursor:'pointer' },

 details:{ background:'#EEF2FF', borderTop:'none' }, 
  tag:(fg='#111827', bg='#F3F4F6') => ({ display:'inline-block', fontSize:12, padding:'2px 8px', borderRadius:999, color:fg, background:bg, border:'1px solid #E5E7EB' }),
  help:{ fontSize:12, color:'#6B7280' },

 detailsGrid2:{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:0, border:'1px solid #CBD5E1', borderRadius:8, overflow:'hidden', background:'#F8FAFF' },
 detailsGrid4:{ display:'grid', gridTemplateColumns:'repeat(4, minmax(160px,1fr))', gap:0, border:'1px solid #CBD5E1', borderRadius:8, overflow:'hidden', background:'#F8FAFF' },
 detailsGridNote:{ display:'grid', gridTemplateColumns:'1fr 220px', gap:0, border:'1px solid #CBD5E1', borderRadius:8, overflow:'hidden', background:'#F8FAFF', alignItems:'center' },
 detailCell:{ padding:12, borderRight:'1px solid #CBD5E1' },
detailsInner:{ border:'2px solid #94A3B8', borderRadius:12, background:'#F8FAFF', padding:12 },

filtersCard:{ border:'1px solid #E6E9EE', borderRadius:12, background:'#fff', boxShadow:'0 6px 22px rgba(2,6,23,.06)', padding:12, marginBottom:10 },
toolbar2:{ display:'grid', gridTemplateColumns:'1fr 1fr auto', gap:12, alignItems:'center', marginTop:12 },
inputBox:{ border:'1px solid #CBD5E1', borderRadius:12, height:52, padding:'0 12px', background:'#fff' },
labelSm:{ fontSize:12, color:'#6B7280', marginBottom:6 },

pagerBar:{ display:'flex', gap:8, alignItems:'center', justifyContent:'center',
  padding:10, background:'#F3F4F6', borderRadius:999 },

pill:(active=false, dark=false)=>({
  padding:'8px 14px', borderRadius:999, border: dark ? '1px solid #111827' : '1px solid #E5E7EB',
  background: dark ? '#111827' : '#FFFFFF', color: dark ? '#FFFFFF' : '#111827',
  fontWeight:700, cursor:'pointer', boxShadow: active ? '0 1px 3px rgba(0,0,0,.15)' : '0 1px 1px rgba(0,0,0,.04)'
}),

pageNumber:(active)=>({
  width:36, height:36, borderRadius:999, display:'inline-flex', alignItems:'center', justifyContent:'center',
  border: active ? '1px solid #E5E7EB' : '1px solid transparent',
  background: active ? '#FFFFFF' : 'transparent',
  boxShadow: active ? '0 2px 6px rgba(0,0,0,.15)' : 'none',
  cursor:'pointer', fontWeight: active ? 800 : 600
}),

ellipsis:{ padding:'0 6px', color:'#6B7280' },


};
 
const fmtQty = (n) => Number(n ?? 0).toFixed(3);
const dt = (v) => {
  try {
    const d = new Date(v);
    if (Number.isNaN(+d)) return '—';
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })}`;
  } catch { return '—'; }
};
const toggleSet = (set, key) => {
  const next = new Set(set);
  next.has(key) ? next.delete(key) : next.add(key);
  return next;
};

// Try parsing a JSON note like: { "reason": "...", "att_key": "..." }
const parseNoteJSON = (note) => {
  if (!note || typeof note !== 'string') return null;
  try {
    const obj = JSON.parse(note);
    if (!obj || typeof obj !== 'object') return null;
    const reason = String(obj.reason ?? '').trim();
    const att_key = String(obj.att_key ?? '').trim();
    return { reason: reason || null, att_key: att_key || null, att_url: att_key ? inventoryMediaURL(att_key) : null };
  } catch { return null; }
};

/* ---- tiny caches for names ---- */
const productCache = new Map(); // `${pid}|${vid??''}` -> { product_name, color_name }
const locCache = new Map();     // id -> "Floor · Zone · Rack · Shelf"
const supplierCacheByGrn = new Map(); // recId -> supplier_name

async function ensureProductAndColor(pid, vid) {
  const key = `${pid}|${vid ?? ''}`;
  if (productCache.has(key)) return productCache.get(key);

  let product_name = `#${pid}`;
  let color_name = '';

  try {
    const p = await getProduct(pid);
    const pdata = p?.data ?? p ?? {};
    product_name = pdata.name || pdata.product_name || product_name;

    if (vid != null) {
      // Try to find variant/colour
      let found = null;
      if (Array.isArray(pdata.variants)) {
        found = pdata.variants.find(v => Number(v.id) === Number(vid));
      }
      if (!found) {
        try {
          const lv = await listVariants(pid);
          const arr = lv?.data ?? lv ?? [];
          found = Array.isArray(arr) ? arr.find(v => Number(v.id) === Number(vid)) : null;
        } catch {}
      }
      color_name = found?.colour || found?.color || found?.name || found?.description || '';
    }
  } catch {
    // keep fallbacks
  }

  const out = { product_name, color_name };
  productCache.set(key, out);
  return out;
}

async function ensureLocationName(id) {
  if (!id) return null;
  if (locCache.has(id)) return locCache.get(id);
  try {
    const r = await getBreadcrumbs(id);
    const bc = r?.data ?? r ?? [];
    const pick = (t) => bc.find(x => String(x.type).toUpperCase() === t)?.name || '';
    const text = [pick('FLOOR'), pick('ZONE'), pick('RACK'), pick('SHELF')].filter(Boolean).join(' · ');
    const out = text || `#${id}`;
    locCache.set(id, out);
    return out;
  } catch {
    const out = `#${id}`;
    locCache.set(id, out);
    return out;
  }
}

async function ensureSupplierNameFromGRN(recId) {
  if (!recId) return null;
  if (supplierCacheByGrn.has(recId)) return supplierCacheByGrn.get(recId);
  try {
    const r = await getReceiving(recId);
    const rec = r?.data ?? r ?? {};
    let name = rec.supplier_name ?? rec?.supplier?.name ?? null;

    // Safety net if only supplier_id present
    if (!name && rec.supplier_id) {
      try {
        const s = await getSupplier(rec.supplier_id);
        name = s?.data?.name ?? s?.name ?? null;
      } catch {}
    }
    supplierCacheByGrn.set(recId, name || null);
    return name || null;
  } catch {
    supplierCacheByGrn.set(recId, null);
    return null;
  }
}

export default function InventoryLedger() {
  // filters
  const [q, setQ] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo]     = useState('');
  const [movements, setMovements] = useState(new Set());  // IN | OUT | TRANSFER
  const [statuses, setStatuses]   = useState(new Set());  // NORMAL | DAMAGED | DEAD
  const [externalOnly, setExternalOnly] = useState(false);

  // data
  const [loading, setLoading] = useState(false);
  const [rows, setRows]       = useState([]);
  const [kpis, setKpis]       = useState({ in_qty:0, out_qty:0, transfers:0, net_qty:0, rows:0 });
  const [err, setErr]         = useState('');

  // pager / sort
  const [page, setPage]       = useState(1);
  const size = 50;
  const [orderBy, setOrderBy] = useState('createdAt');
  const [orderDir, setOrderDir] = useState('DESC'); // ASC|DESC

  // row details state
  const [openRows, setOpenRows] = useState(new Set());      // ids
  const [enriched, setEnriched] = useState(new Map());      // id -> { product_name, color_name, from_name, to_name, supplier_name, note_json }


  const [searchPid, setSearchPid] = useState(undefined); // resolved product_id from q
const [searchVid, setSearchVid] = useState(undefined); // resolved variant_id (colour) from q
const [total, setTotal] = useState(0);
 const params = useMemo(() => {
   const usingProductFilter = Boolean(searchPid);
   return {
     q: usingProductFilter ? undefined : (q || undefined),
     date_from: dateFrom || undefined,
     date_to: dateTo || undefined,
     movement: movements.size ? Array.from(movements).join(',') : undefined,
     status: statuses.size ? Array.from(statuses).join(',') : undefined,
     external_only: externalOnly ? '1' : undefined,
     product_id: searchPid || undefined,
     variant_id: usingProductFilter ? (searchVid || undefined) : undefined,
     order_by: orderBy,
     order_dir: orderDir,
     limit: size,
     offset: (page - 1) * size,
   };
 }, [q, dateFrom, dateTo, movements, statuses, externalOnly, orderBy, orderDir, page, searchPid, searchVid]);
  const load = useCallback(async () => {
    setLoading(true); setErr('');
    try {
      const [list, sums] = await Promise.all([
  listLedgerEntries(params),
  getLedgerStats({ ...params, limit: undefined, offset: undefined }),
]);

const arr = list?.rows || list?.data?.rows || list || [];
setRows(Array.isArray(arr) ? arr : []);

const k = sums?.kpis || sums?.data?.kpis || {};
const totalRows =
  Number(list?.total ?? list?.data?.total ?? k.rows ?? 0);

setTotal(totalRows);
setKpis({
  in_qty: Number(k.in_qty || 0),
  out_qty: Number(k.out_qty || 0),
  transfers: Number(k.transfers || 0),
  net_qty: Number(k.net_qty || 0),
  rows: Number(k.rows ?? totalRows),
});
    } catch (e) {
      setErr(e?.message || 'Failed to load ledger');
      setRows([]); setKpis({ in_qty:0, out_qty:0, transfers:0, net_qty:0, rows:0 });
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => { load(); }, [load]);

  // reset paging when filters change
  useEffect(() => { setPage(1); }, [q, dateFrom, dateTo, movements, statuses, externalOnly]);



/* --- INSERT THIS BLOCK --- */
// Resolve q -> product_id / variant_id (colour) using product endpoints
useEffect(() => {
  let alive = true;
  const t = setTimeout(async () => {
    const text = (q || '').trim();
    if (text.length < 2) {
      if (alive) { setSearchPid(undefined); setSearchVid(undefined); }
      return;
    }
    try {
     const pr = await listProducts({ q: text, limit: 5 });
     const productsArr = pr?.rows || pr?.data?.rows || pr?.data || pr || [];
     const lc = text.toLowerCase();
     const list = Array.isArray(productsArr) ? productsArr : [];
     const p = list.find(prod =>
       String(prod.name || prod.product_name || '').toLowerCase().includes(lc)
     );
      if (!alive) return;

      if (!p) { setSearchPid(undefined); setSearchVid(undefined); return; }
      setSearchPid(p.id);

      try {
           const vr = await listVariants(p.id);
       const arr = vr?.rows || vr?.data?.rows || vr?.data || vr || [];
       const hit = (Array.isArray(arr) ? arr : []).find(v =>
         String(v.colour || v.color || v.name || '').toLowerCase().includes(lc)
       );
        setSearchVid(hit ? hit.id : undefined);
      } catch {
        setSearchVid(undefined);
      }
    } catch {
      if (alive) { setSearchPid(undefined); setSearchVid(undefined); }
    }
  }, 250);

  return () => { alive = false; clearTimeout(t); };
}, [q]);
/* --- END INSERT --- */
  // Prefetch product & variant names for visible rows so main table shows names
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const newMap = new Map(enriched);
      for (const r of rows) {
        const key = r.id;
        const pv = await ensureProductAndColor(r.product_id, r.variant_id);
        if (cancelled) return;
        const prev = newMap.get(key) || {};
        newMap.set(key, { ...prev, product_name: pv.product_name, color_name: pv.color_name });
      }
      if (!cancelled) setEnriched(newMap);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

const totalPages = Math.max(1, Math.ceil((total || 0) / size));
  const exportCSV = () => exportLedgerCSV(params);

  const resetFilters = () => {
    setQ(''); setDateFrom(''); setDateTo('');
    setMovements(new Set()); setStatuses(new Set());
    setExternalOnly(false);
    setOrderBy('createdAt'); setOrderDir('DESC'); setPage(1);
  };

  const headerSort = (key) => {
    if (orderBy === key) {
      setOrderDir((d) => (d === 'ASC' ? 'DESC' : 'ASC'));
    } else {
      setOrderBy(key); setOrderDir('ASC');
    }
  };

  const toggleRow = async (row) => {
    const next = new Set(openRows);
    const isOpen = next.has(row.id);
    if (isOpen) {
      next.delete(row.id);
      setOpenRows(next);
      return;
    }
    next.add(row.id);
    setOpenRows(next);

    // Enrich details if not already
    if (!enriched.get(row.id)?.from_name || !enriched.get(row.id)?.to_name || !enriched.get(row.id)?.supplier_checked) {
      const [from_name, to_name] = await Promise.all([
        ensureLocationName(row.from_location_id),
        ensureLocationName(row.to_location_id),
      ]);

      // Supplier name when GRN/RECEIVING refs
      let supplier_name = enriched.get(row.id)?.supplier_name ?? null;
      let supplier_checked = true;
      const refType = String(row.ref_type || '').toUpperCase();

      if (['GRN', 'RECEIVING'].includes(refType) && row.ref_id) {
        supplier_name = await ensureSupplierNameFromGRN(row.ref_id);
      }

      const note_json = parseNoteJSON(row.note);

      setEnriched(m => {
        const prev = m.get(row.id) || {};
        return new Map(m).set(row.id, {
          ...prev,
          from_name: from_name || null,
          to_name: to_name || null,
          supplier_name: supplier_name || null,
          supplier_checked,
          note_json,
        });
      });
    }
  };

  const snoBase = (page - 1) * size;

  function buildPagerItems(curr, total, radius = 1) {
  // returns something like: [1, '…', 4, 5, 6, '…', total]
  const items = [];
  if (total <= 7) { for (let i = 1; i <= total; i++) items.push(i); return items; }

  items.push(1);
  if (curr > 2 + radius) items.push('…');

  const start = Math.max(2, curr - radius);
  const end   = Math.min(total - 1, curr + radius);
  for (let p = start; p <= end; p++) items.push(p);

  if (curr < total - 1 - radius) items.push('…');
  items.push(total);
  return items;
}

  return (
    <div style={S.page}>
      {/* Top bar */}
      <div style={S.top}>
        <div style={S.title}>Inventory Ledger</div>
        <button style={S.btn} onClick={load} title="Reload">
          <RefreshCw size={16}/> Reload
        </button>
        <button style={S.btn} onClick={exportCSV} title="Export CSV">
          <Download size={16}/> Export
        </button>
      </div>

{/* Filters */}
<div style={S.filtersCard}>
  <div style={S.toolbar}>
    <div style={S.searchWrap}>
      <Search size={16} color="#6B7280" />
      <input
        style={S.input}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search product / colour / note / id / idempotency key…"
      />
    </div>

    <div style={{ display:'grid' }}>
      <label style={S.labelSm}>From</label>
      <input
        type="date"
        value={dateFrom}
        onChange={(e)=> setDateFrom(e.target.value)}
        style={S.inputBox}
      />
    </div>

    <div style={{ display:'grid' }}>
      <label style={S.labelSm}>To</label>
      <input
        type="date"
        value={dateTo}
        onChange={(e)=> setDateTo(e.target.value)}
        style={S.inputBox}
      />
    </div>

    <div style={{ display:'flex', justifyContent:'flex-end' }}>
      <button style={S.btn} onClick={resetFilters} title="Reset all filters">
        <Filter size={16}/> Reset
      </button>
    </div>
    
  </div>







  {/* Movement + Status + External now lives in row 2, with better spacing */}
  <div style={S.toolbar2}>
    <div>
      <div style={S.small}>Movement</div>
      <div style={S.chipRow}>
        {['IN','OUT','TRANSFER'].map(m => (
          <span
            key={m}
            role="button"
            onClick={() => setMovements(s => toggleSet(s, m))}
            style={S.chip(
              m==='IN' ? '#ECFDF5' : m==='OUT' ? '#FEE2E2' : '#E0E7FF',
              m==='IN' ? '#047857' : m==='OUT' ? '#B91C1C' : '#3730A3',
              movements.has(m)
            )}
          >
            {m}
          </span>
        ))}
      </div>
    </div>

    <div>
      <div style={S.small}>Status</div>
      <div style={S.chipRow}>
        {['NORMAL','DAMAGED','DEAD'].map(s => (
          <span
            key={s}
            role="button"
            onClick={() => setStatuses(t => toggleSet(t, s))}
            style={S.chip('#F3F4F6', '#111827', statuses.has(s))}
          >
            {s}
          </span>
        ))}
      </div>
    </div>

    <label style={{ alignSelf:'end', display:'inline-flex', alignItems:'center', gap:8, padding:'10px 12px', border:'1px solid #CBD5E1', borderRadius:10 }}>
      <input type="checkbox" checked={externalOnly} onChange={(e)=> setExternalOnly(e.target.checked)} />
      <span><strong>External only</strong> <span style={S.small}>(OUT to null)</span></span>
    </label>
  </div>
</div>

      {/* KPIs */}
      <div style={{ ...S.card, marginBottom: 10 }}>
        <div style={S.kpiGrid}>
          <div style={S.kpi}>
            <div style={S.kpiLabel}>IN Qty</div>
            <div style={{ ...S.kpiValue, color:'#047857' }}>{fmtQty(kpis.in_qty)}</div>
          </div>
          <div style={S.kpi}>
            <div style={S.kpiLabel}>OUT Qty</div>
            <div style={{ ...S.kpiValue, color:'#B91C1C' }}>{fmtQty(kpis.out_qty)}</div>
          </div>
          <div style={S.kpi}>
            <div style={S.kpiLabel}>Transfers</div>
            <div style={S.kpiValue}>{kpis.transfers}</div>
          </div>
          <div style={S.kpi}>
            <div style={S.kpiLabel}>Net Qty (IN − OUT)</div>
            <div style={S.kpiValue}>{fmtQty(kpis.net_qty)}</div>
          </div>
          <div style={S.kpi}>
            <div style={S.kpiLabel}>Rows (current filter)</div>
            <div style={S.kpiValue}>{kpis.rows}</div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div style={S.card}>
        <div style={S.tableWrap}>
          <table style={S.table}>
            <thead style={S.thead}>
              <tr>
                <th style={{...S.th, width:70}}>S/N</th>
                <th style={S.th}>Product</th>
                <th style={S.th}>Colour</th>
                <th style={{ ...S.th, textAlign:'right' }} onClick={() => headerSort('qty_signed_nos')}>Qty</th>
                <th style={S.th}>Movement</th>
                <th style={S.th} onClick={() => headerSort('status_flag')}>Status</th>
                <th style={S.th} onClick={() => headerSort('createdAt')}>Date/Time</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 7 }).map((__, j) => (
                      <td key={j} style={j===3 ? S.tdNum : S.td}>
                        <div style={{ height: 14, width: 140, background:'#F3F4F6', borderRadius:4 }} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: 24, textAlign: 'center', color: '#6B7280' }}>
                    No ledger entries for the selected filters.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => {
                  const qtyAbs = Math.abs(Number(r.qty_signed_nos || 0));
                  const mv = String(r.movement_type || '').toUpperCase();
                  const mvColor = mv === 'IN' ? '#065F46' : mv === 'OUT' ? '#991B1B' : '#3730A3';
                  const mvBg = mv === 'IN' ? '#ECFDF5' : mv === 'OUT' ? '#FEE2E2' : '#E0E7FF';
                  const e = enriched.get(r.id) || {};
                  const isOpen = openRows.has(r.id);
                  const sno = snoBase + idx + 1;

                  return (
                    <React.Fragment key={`${r.id}-${r.createdAt}`}>
                      <tr
                        onClick={() => toggleRow(r)}
                        style={{ cursor:'pointer' }}
                      >
                        <td style={S.td}>
                          <div style={S.rowBtn}>
                            {isOpen ? <ChevronDown size={16}/> : <CaretRight size={16}/>}
                            <strong>{sno}</strong>
                          </div>
                        </td>
                        <td style={S.td}>
                          <div style={{ fontWeight:800 }}>{e.product_name || `#${r.product_id}`}</div>
                          <div style={S.small}>#{r.id}</div>
                        </td>
                        <td style={S.td}>
                          {e.color_name || (r.variant_id != null ? `#${r.variant_id}` : '—')}
                        </td>
                        <td style={S.tdNum}><div style={{ fontWeight:900 }}>{fmtQty(qtyAbs)}</div></td>
                        <td style={S.td}>
                          <span style={{ ...S.chip(mvBg, mvColor, true) }}>{mv || '—'}</span>
                        </td>
                        <td style={S.td}><strong>{r.status_flag || '—'}</strong></td>
                        <td style={S.td}>{dt(r.createdAt)}</td>
                      </tr>

                      {isOpen && (
                        <tr>
                          <td colSpan={7} style={S.details}>
                            <div style={{ ...S.detailsInner, display:'grid', gap:12 }}>
                              {/* Locations */}
<div style={S.detailsGrid2}>
  <div style={S.detailCell}>
    <div style={S.small}>From</div>
    <div><span style={S.tag()}>{e.from_name ?? '—'}</span></div>
  </div>
  <div style={{ ...S.detailCell, borderRight:'none' }}>
    <div style={S.small}>To</div>
    <div><span style={S.tag()}>{e.to_name ?? '—'}</span></div>
  </div>
</div>

                              {/* Reason / Ref / Supplier / Batch */}
                            <div style={S.detailsGrid4}>
  <div style={S.detailCell}>
    <div style={S.small}>Reason</div>
    <div><span style={S.tag()}>{r.reason_code || '—'}</span></div>
  </div>
  <div style={S.detailCell}>
    <div style={S.small}>Reference</div>
    <div style={{ display:'flex', gap:8, alignItems:'center', flexWrap:'wrap' }}>
      <span style={S.tag()}>{r.ref_type || '—'}</span>
      {r.ref_id != null && <span style={S.tag()}>{`#${r.ref_id}`}</span>}
    </div>
  </div>
  <div style={S.detailCell}>
    <div style={S.small}>Supplier (if GRN)</div>
    <div>{e.supplier_name || '—'}</div>
  </div>
  <div style={{ ...S.detailCell, borderRight:'none' }}>
    <div style={S.small}>Put-away batch</div>
    <div>{r.putaway_batch_id != null ? `#${r.putaway_batch_id}` : '—'}</div>
  </div>
</div>

                              {/* Note / Attachment */}
                             <div style={S.detailsGridNote}>
  <div style={S.detailCell}>
    <div style={S.small}>Note</div>
    {e.note_json?.reason ? (
      <div style={{ marginTop:4 }}>{e.note_json.reason}</div>
    ) : (
      <div style={{ marginTop:4 }}>{r.note || '—'}</div>
    )}
  </div>
  <div style={{ ...S.detailCell, borderRight:'none', textAlign:'right' }}>
    {e.note_json?.att_url && (
      <a href={e.note_json.att_url} target="_blank" rel="noreferrer" style={{ ...S.btn }}>
        <ExternalLink size={16}/> View image
      </a>
    )}
  </div>
</div>

                              {/* Technicals */}
                              <div style={{ display:'flex', gap:12, flexWrap:'wrap' }}>
                                <span style={S.tag('#111827','#F3F4F6')}>Ledger ID: #{r.id}</span>
                                {r.idempotency_key && <span style={S.tag('#6B7280','#F9FAFB')}>Idem: {String(r.idempotency_key).slice(0,16)}…</span>}
                                <span style={S.tag('#6B7280','#F9FAFB')}>User: {r.user_id ?? '—'}</span>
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

       {/* Pager */}
<div style={S.pagerBar}>
  <button
    style={S.pill(false)}
    onClick={() => setPage(p => Math.max(1, p - 1))}
    disabled={page <= 1 || loading}
  >
    Previous
  </button>

  {buildPagerItems(page, totalPages, 1).map((it, i) =>
    it === '…' ? (
      <span key={`e-${i}`} style={S.ellipsis}>…</span>
    ) : (
      <button
        key={`p-${it}`}
        style={S.pageNumber(it === page)}
        onClick={() => setPage(it)}
        disabled={loading || it === page}
        aria-current={it === page ? 'page' : undefined}
      >
        {it}
      </button>
    )
  )}

  <button
    style={S.pill(false, true)}
    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
    disabled={page >= totalPages || loading}
  >
    Next
  </button>
</div>
      </div>

      {err && <div style={{ marginTop:10, color:'#B91C1C' }}>{err}</div>}

      <div style={{ marginTop:10, ...S.help }}>
        Tips: click a row to see full details. “External only” shows **OUT → null** (write-offs). Sorting toggles on column headers (Qty, Status, Date).
      </div>
    </div>
  );
}