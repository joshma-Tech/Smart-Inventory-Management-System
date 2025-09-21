// services/purchase-order-service/purchase-frontend/src/pages/StockinReceiving.jsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, List, Search } from 'lucide-react';
import { listReceiving, exportPO, getProduct } from '../api.js';

/* ---------- small utils ---------- */
const pad = (n) => String(n).padStart(2, '0');
const isoDateOnly = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
};
const todayISO = () => isoDateOnly(new Date());
const fmtDateTime = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
};

/* ---------- simple caches ---------- */
const productCache = new Map(); // item_id -> product
const poCache = new Map();      // po_id   -> { po_number, supplier_name }

async function ensureProduct(itemId) {
  if (!itemId) return {};
  if (productCache.has(itemId)) return productCache.get(itemId);
  try {
    const r = await getProduct(itemId);
    const p = r?.data ?? r ?? {};
    const out = {
      id: p.id ?? itemId,
      name: p.name || p.product_name || p.item_name || `#${itemId}`,
      barcode: p.barcode || p.ean || '',
      shortcut_code: p.shortcut_code || p.sku || p.code || '',
      department_id: p.department_id ?? null,
      category_id: p.category_id ?? null,
      uom: p.uom || p.uom_name || p.unit || '',
      image: p.image_url || p.image || null,
    };
    productCache.set(itemId, out);
    return out;
  } catch {
    const out = { id: itemId, name: `#${itemId}`, barcode: '', shortcut_code: '', department_id: null, category_id: null, uom: '', image: null };
    productCache.set(itemId, out);
    return out;
  }
}

async function ensurePO(poId) {
  if (!poId) return { po_number: '', supplier_name: '' };
  if (poCache.has(poId)) return poCache.get(poId);
  try {
    const r = await exportPO(poId);
    const h = r?.data ?? r ?? {};
    const out = {
      po_number:
        h.po_number_code || h.po_number || h.po_code || h.local_purchase_po_number || String(poId),
      supplier_name: h.supplier_name || h.party_name || h.supplier || '',
    };
    poCache.set(poId, out);
    return out;
  } catch {
    const out = { po_number: String(poId), supplier_name: '' };
    poCache.set(poId, out);
    return out;
  }
}

/* ---------- styles ---------- */
const S = {
  page: { padding: 20, fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial', color: '#111827' },
  top:  { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title:{ fontSize: 22, fontWeight: 800 },
  btn:  { padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700 },
  primary:{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#4F46E5', color: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700 },
  input:{ height: 44, padding: '10px 12px', borderRadius: 8, border: '1px solid #E6E9EE' },
  topBar:{ display: 'grid', gridTemplateColumns: 'minmax(360px, 1fr) auto auto auto', gap: 12, alignItems: 'center', marginBottom: 12 },

  pillsRow:{ display:'flex', gap: 8, alignItems:'center' },
  pill:(active)=>({ border:'1px solid #E6E9EE', padding:'6px 10px', borderRadius:999, cursor:'pointer', background: active ? '#EEF2FF' : '#fff', fontWeight:600 }),

  card:{ border:'1px solid #E6E9EE', borderRadius: 8, background:'#fff' },
  tableWrap:{ overflowX: 'auto' },
  table:{ width:'100%', minWidth: 1200, borderCollapse:'separate', borderSpacing:0 },
  thead:{ background:'#F3F4F6' },
  th:{ padding:'12px 16px', borderBottom:'1px solid #D7DEE8', borderRight:'1px solid #D7DEE8', textAlign:'left', fontWeight:700 },
  td:{ padding:'12px 16px', borderBottom:'1px solid #E6E9EE', borderRight:'1px solid #E6E9EE' },

  tag:(c)=>({ display:'inline-block', padding:'4px 8px', borderRadius:999, fontWeight:700, background:c.bg, color:c.fg }),
  statusPill:(s)=> {
    const map = {
      'in receiving': { bg:'#E0F2FE', fg:'#1D4ED8' },
      'blocked':      { bg:'#FEE2E2', fg:'#991B1B' },
      'damaged':      { bg:'#FEF3C7', fg:'#92400E' },
      'moved':        { bg:'#ECFDF5', fg:'#047857' },
    };
    const k = String(s||'').toLowerCase();
    return (map[k] || { bg:'#EEF2FF', fg:'#3730A3' });
  },

  pager:{ display:'flex', gap:8, alignItems:'center', justifyContent:'center', padding:12 },
  pagerBtn:{ padding:'8px 10px', borderRadius:6, border:'1px solid #E6E9EE', background:'#fff', cursor:'pointer' },

  imgBox:{ width:38, height:38, borderRadius:6, background:'#F3F4F6', display:'flex', alignItems:'center', justifyContent:'center', overflow:'hidden' },
  img:{ width:'100%', height:'100%', objectFit:'cover' },
  small:{ fontSize:12, color:'#6B7280' },
};

export default function StockinReceiving() {
  const navigate = useNavigate();

  // filters
  const [q, setQ] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [onlyToday, setOnlyToday] = useState(false);
  const [status, setStatus] = useState('all'); // all | In Receiving | Blocked | Damaged | Moved

  // data
  const [rawRows, setRawRows] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  // pager
  const [page, setPage] = useState(1);
  const size = 20;

  const clearDates = () => { setDateFrom(''); setDateTo(''); setOnlyToday(false); setPage(1); };

  const load = useCallback(async () => {
    setLoading(true); setErr('');
    try {
      const params = {
        page: 1, size: 1000,
        ...(status !== 'all' ? { status } : {}),
        ...(onlyToday ? { date_from: todayISO(), date_to: todayISO() } : {}),
        ...(dateFrom ? { date_from: dateFrom } : {}),
        ...(dateTo ? { date_to: dateTo } : {}),
        q: q.trim() || undefined, // matches rack/position server-side; others are client-side
      };
      const resp = await listReceiving(params); // ← uses gateway /purchase/grn/receiving
      const arr  = resp?.data ?? resp ?? [];

      // normalize minimal shape we use on UI; keep includes
      const base = arr.map((r) => ({
        id: r.id,
        item_id: r.item_id ?? r.product_id ?? r.variant_id ?? null,
        grn_line_id: r.grn_line_id ?? null,
        accepted_qty: Number(r.accepted_qty ?? r.qty ?? 0),

        location_area_id: r.location_area_id ?? null,
        location_area: r.location_area || null, // { id, name } if included
        rack_no: r.rack_no || '',
        position_no: r.position_no || '',
        status: r.status || 'In Receiving',
        notes: r.notes || '',

        created_at: r.created_at || r.createdAt || null,

        // from include path: grn_line.grn.po_id
        _po_id:
          r?.grn_line?.grn?.po_id ??
          r?.grn_line?.po_id ??
          r?.grn?.po_id ?? null,
      }));

      setRawRows(base);
      setPage(1);
    } catch (e) {
      setErr(e?.message || 'Failed to load stock in receiving');
      setRawRows([]);
    } finally {
      setLoading(false);
    }
  }, [q, dateFrom, dateTo, onlyToday, status]);

  useEffect(() => { load(); }, [load]);

  // derive + enrich current page
  useEffect(() => {
    (async () => {
      // client-side search across many fields
      const needle = q.trim().toLowerCase();
      let list = rawRows.filter((r) => {
        if (!needle) return true;
        const areaName = r.location_area?.name || '';
        const hay = [
          areaName, r.rack_no, r.position_no, r.status,
          r.item_id, r.grn_line_id, r._po_id,
        ].map(x => String(x ?? '').toLowerCase());
        return hay.some((h) => h.includes(needle));
      });

      // status guard
      if (status !== 'all') {
        list = list.filter((r) => String(r.status).toLowerCase() === status.toLowerCase());
      }

      // client-side date guard (in case backend didn’t filter)
      if (onlyToday || dateFrom || dateTo) {
        const from = onlyToday ? todayISO() : dateFrom;
        const to   = onlyToday ? todayISO() : dateTo;
        list = list.filter((r) => {
          const d = isoDateOnly(r.created_at);
          if (!d) return false;
          if (from && d < from) return false;
          if (to && d > to) return false;
          return true;
        });
      }

      // sort newest first
      list.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));

      // paginate
      const start = (page - 1) * size;
      const slice = list.slice(start, start + size);

      // enrich this page with product + PO header (cached)
      const enriched = await Promise.all(slice.map(async (r) => {
        const prod = await ensureProduct(r.item_id);
        const poh  = await ensurePO(r._po_id);

        return {
          ...r,
          _product_name: prod.name,
          _barcode: prod.barcode,
          _code: prod.shortcut_code,
          _dept: prod.department_id ?? '',
          _cat: prod.category_id ?? '',
          _uom: prod.uom || '',
          _img: prod.image || null,
          _po_number: poh.po_number || '',
          _supplier: poh.supplier_name || '',
          _area_name: r.location_area?.name || '',
        };
      }));

      setRows(enriched);
    })();
  }, [rawRows, q, status, dateFrom, dateTo, onlyToday, page]);

  const totalPages = Math.max(1, Math.ceil(rawRows.length / size));
  const onMoveToInventory = (row) => {
    window.alert('Feature coming soon');
  };

  return (
    <div style={S.page}>
      {/* top */}
      <div style={S.top}>
        <button style={S.btn} onClick={() => navigate('/grn')}>
          <ArrowLeft size={16}/> Back
        </button>
        <div style={S.title}>Stock in Receiving</div>
        <button style={S.btn} onClick={load}><List size={16}/> Reload</button>
      </div>

      {/* filters */}
      <div style={S.topBar}>
        {/* search */}
        <div style={{ padding:'0 8px', border:'1px solid #E6E9EE', borderRadius:8, display:'flex', alignItems:'center', gap:8, height:44 }}>
          <Search size={16} color="#6B7280"/>
          <input
            placeholder="Search product / barcode / code / PO # / supplier / area / rack / position…"
            value={q}
            onChange={(e)=>{ setQ(e.target.value); setPage(1); }}
            style={{ border:'none', outline:'none', flex:1 }}
          />
        </div>

        {/* date range */}
        <div style={{ display:'flex', alignItems:'center', gap:8, justifySelf:'end' }}>
          <input type="date" value={dateFrom} onChange={(e)=>{ setDateFrom(e.target.value); setOnlyToday(false); setPage(1); }} style={S.input} title="From" />
          <span>to</span>
          <input type="date" value={dateTo} onChange={(e)=>{ setDateTo(e.target.value); setOnlyToday(false); setPage(1); }} style={S.input} title="To" />
          {(dateFrom || dateTo || onlyToday) && (
            <button style={S.pagerBtn} onClick={clearDates}>Clear</button>
          )}
        </div>

        {/* received today */}
        <div style={S.pillsRow}>
          <div
            role="button"
            onClick={() => { setOnlyToday(true); setDateFrom(''); setDateTo(''); setPage(1); }}
            style={S.pill(onlyToday)}
            title="Show entries received today"
          >
            Received Today
          </div>
        </div>

        {/* status */}
        <div style={{ justifySelf:'end' }}>
          <select
            value={status}
            onChange={(e)=>{ setStatus(e.target.value); setPage(1); }}
            style={S.input}
            title="Status"
          >
            <option value="all">All status</option>
            <option>In Receiving</option>
            <option>Blocked</option>
            <option>Damaged</option>
            <option>Moved</option>
          </select>
        </div>
      </div>

      {/* table */}
      <div style={S.card}>
        <div style={S.tableWrap}>
          <table style={S.table}>
            <thead style={S.thead}>
              <tr>
                <th style={{ ...S.th, width: 160 }}>PO #</th>
                <th style={{ ...S.th, width: 220 }}>Supplier</th>
                <th style={{ ...S.th, width: 90 }}>Dept</th>
                <th style={{ ...S.th, width: 90 }}>Category</th>
                <th style={{ ...S.th, minWidth: 280 }}>Product</th>
                <th style={{ ...S.th, width: 80 }}>UOM</th>
                <th style={{ ...S.th, width: 120, textAlign:'right' }}>Qty (Accepted)</th>
                <th style={{ ...S.th, width: 160 }}>Area</th>
                <th style={{ ...S.th, width: 120 }}>Rack</th>
                <th style={{ ...S.th, width: 120 }}>Position</th>
                <th style={{ ...S.th, width: 120 }}>Status</th>
                <th style={{ ...S.th, width: 180 }}>Received On</th>
                <th style={{ ...S.th, width: 160, textAlign:'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 13 }).map((__, j) => (
                      <td key={j} style={S.td}>
                        <div style={{ height: 14, width: 120, background:'#F3F4F6', borderRadius:4 }} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr><td colSpan={13} style={{ padding: 24, textAlign:'center', color:'#6B7280' }}>No records.</td></tr>
              ) : rows.map((r) => {
                const s = S.statusPill(r.status);
                return (
                  <tr key={r.id}>
                    <td style={S.td}>{r._po_number || '—'}</td>
                    <td style={S.td}>{r._supplier || '—'}</td>
                    <td style={S.td}>{r._dept ?? '—'}</td>
                    <td style={S.td}>{r._cat ?? '—'}</td>
                    <td style={S.td}>
                      <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                        <div style={S.imgBox}>
                          {r._img ? <img src={r._img} alt="" style={S.img}/> : <span style={{ ...S.small, fontWeight:700 }}>{String(r._product_name || '').slice(0,1) || '•'}</span>}
                        </div>
                        <div>
                          <div style={{ fontWeight:600, maxWidth: 320, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                            {r._product_name || `#${r.item_id}`}
                          </div>
                          <div style={S.small}>
                            {r._code ? `${r._code}` : ''}{r._code && (r._barcode ? ' · ' : '')}{r._barcode || ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td style={S.td}>{r._uom || '—'}</td>
                    <td style={{ ...S.td, textAlign:'right' }}>{(r.accepted_qty ?? 0).toFixed(3)}</td>
                    <td style={S.td}>{r._area_name || (r.location_area_id ? `#${r.location_area_id}` : '—')}</td>
                    <td style={S.td}>{r.rack_no || '—'}</td>
                    <td style={S.td}>{r.position_no || '—'}</td>
                    <td style={S.td}><span style={S.tag(s)}>{r.status}</span></td>
                    <td style={S.td}>{fmtDateTime(r.created_at)}</td>
                    <td style={{ ...S.td, textAlign:'right' }}>
                      <button className="reset" style={S.primary} onClick={() => onMoveToInventory(r)}>
                        Move to inventory
                      </button>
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
          <div>Page {page} of {Math.max(1, Math.ceil(rawRows.length / size))}</div>
          <button style={S.pagerBtn} onClick={() => setPage((p) => Math.min(Math.max(1, Math.ceil(rawRows.length / size)), p + 1))} disabled={page >= Math.max(1, Math.ceil(rawRows.length / size))}>Next</button>
        </div>
      </div>

      {err && <div style={{ marginTop: 10, color:'#B91C1C' }}>{err}</div>}
    </div>
  );
}