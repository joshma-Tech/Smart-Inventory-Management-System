// services/purchase-order-service/purchase-frontend/src/pages/StockinReceiving.jsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, List, Search, Package } from 'lucide-react';
import { listReceiving, exportPO, getProduct, listUoms, mediaURL } from '../api.js';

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

const absImage = (src) => {
  if (!src) return '';
  if (typeof src !== 'string') return '';
  if (/^https?:\/\//i.test(src)) return src;
  if (src.startsWith('/product/media/')) {
    const key = src.slice('/product/media/'.length);
    try { return mediaURL(decodeURIComponent(key)); } catch { return mediaURL(key); }
  }
  return mediaURL(src);
};

const statusLabel = (s) =>
  (s === 'Blocked' || s === 'Damaged') ? 'Rejected' : (s || '');

/* ---------- caches ---------- */
const productCache = new Map(); // key -> normalized product
const poCache = new Map();      // po_id -> normalized po header
const uomLabelCache = new Map(); // sell_uom_id -> label
async function ensureProduct(productId, variantId = null) {
  if (!productId) return {};
  const cacheKey = `${productId}|${variantId ?? ''}`;
  if (productCache.has(cacheKey)) return productCache.get(cacheKey);
  try {
    // Ask for rich data just like PoEditor
    let r = await getProduct(`${productId}?include=variants,uoms`);
  const p = r?.data ?? r ?? {};

    // pick a variant (for color/image) if we have one
    const variants = Array.isArray(p.variants) ? p.variants : [];
    const v = variantId != null
      ? variants.find(x => Number(x?.id) === Number(variantId))
      : null;

    // pick a reasonable UOM (variant-scoped first, else first available)
   const uoms = Array.isArray(p.uoms) ? p.uoms : [];
 uoms.forEach(u => {
   const id = u.id ?? u.uom_id ?? u.sell_uom_id ?? u.unit_id;
   if (id != null) {
     const label = u.sell_uom || u.name || u.code || u.label || String(id);
     uomLabelCache.set(id, label);
   }
 });

    const out = {
      id: p.id ?? productId,
      name: p.name || p.product_name || p.item_name || p.title || `#${productId}`,
      barcode: p.barcode || p.ean || p.upc || '',
      shortcut_code: p.shortcut_code || p.sku || p.code || p.item_code || '',
      department_id: p.department_id ?? p.dept_id ?? null,
      department_name: p.department_name || p.dept_name || p.department?.name || '',
      category_id: p.category_id ?? null,
      category_name: p.category_name || p.category?.name || '',

      // UOM (prefer variant-scoped uom, else product-level fields)
           uom:
        p.uom_name || p.uom || p.unit || p.unit_name || p.uom?.name || '',
      // Preferred color (variant > product)
      variant_color:
        v?.colour || v?.color || v?.description || '',
      color_name:
        v?.colour || v?.color || v?.description ||
        p.color_name || p.colour_name || p.colour || p.color || p.variant_color || p.attributes?.color || '',
      // Preferred image (variant > product), normalized to absolute
      variant_image: absImage(v?.image_url || v?.image_key || ''),
      image: absImage(p.image_url || p.thumbnail || p.image_key || p.image || p.thumb || ''),
     };



    productCache.set(cacheKey, out);
    return out;
  } catch {
    const out = {
      id: productId, name: `#${productId}`, barcode: '', shortcut_code: '',
      department_id: null, department_name: '',
      category_id: null, category_name: '',
      uom: '', color_name: '', image: null
    };
    productCache.set(cacheKey, out);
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
      supplier_name:
        h.supplier_name || h.party_name || h.supplier || h.vendor_name || '',
        linesById: new Map(),
    };
       const lines = Array.isArray(h.lines) ? h.lines : [];
    for (const L of lines) {
      const id = L.id ?? L.line_id ?? L.po_line_id;
      if (id == null) continue;
      out.linesById.set(id, {
        id,
        product_id: L.product_id ?? null,
        variant_id: L.variant_id ?? null,
        sell_uom_id: L.sell_uom_id ?? null,
        color: L.color || L.colour || null,
        image_url: L.image_url || null,
      });
    }
    poCache.set(poId, out);
    return out;
  } catch {
    const out = { po_number: String(poId), supplier_name: '' };
    poCache.set(poId, out);
    return out;
  }
}

async function ensureUomLabel(uomId, productId) {
  if (!uomId) return '';
  if (uomLabelCache.has(uomId)) return uomLabelCache.get(uomId);
  try {
    const r = await listUoms(productId);
    const arr = r?.data ?? r ?? [];
    arr.filter(Boolean).forEach(u => {
      const id = u.id ?? u.uom_id ?? u.sell_uom_id ?? u.unit_id;
      if (id == null) return;
      const label = u.sell_uom || u.name || u.code || u.label || String(id);
      uomLabelCache.set(id, label);
    });
    return uomLabelCache.get(uomId) || '';
  } catch {
    return '';
  }
}

/* ---------- styles ---------- */
const S = {
  page: { padding: 20, fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial', color: '#111827' },
  top:  { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title:{ fontSize: 22, fontWeight: 800 },
  btn:  { padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700 },
  primary:{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#4F46E5', color: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700 },

  input:{ height: 40, padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', outline: 'none' },
  topBar:{
    display: 'grid',
    gridTemplateColumns: 'minmax(260px, 0.9fr) auto auto auto auto',
    gap: 10, alignItems: 'center', marginBottom: 12
  },

  pillsRow:{ display:'flex', gap: 8, alignItems:'center' },
  pill:(active)=>({
    border:'1px solid #E6E9EE', padding:'4px 10px', borderRadius:999,
    cursor:'pointer', background: active ? '#EEF2FF' : '#fff', fontWeight:700, fontSize: 12
  }),

  card:{ border:'1px solid #E6E9EE', borderRadius: 12, background:'#fff', boxShadow:'0 6px 22px rgba(2,6,23,.06)' },
  tableWrap:{ overflowX: 'auto' },
  table:{ width:'100%', minWidth: 1280, borderCollapse:'separate', borderSpacing:0 },
  thead:{ background:'#F9FAFB' },
  th:{ padding:'12px 14px', borderBottom:'1px solid #E6E9EE', borderRight:'1px solid #E6E9EE', textAlign:'left', fontWeight:800, color:'#334155' },
  td:{ padding:'12px 14px', borderBottom:'1px solid #F3F4F6', borderRight:'1px solid #F3F4F6' },

  tag:(c)=>({ display:'inline-block', padding:'2px 10px', lineHeight:'20px', borderRadius:999, fontWeight:700, fontSize:12, background:c.bg, color:c.fg }),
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
  pagerBtn:{ padding:'8px 10px', borderRadius:8, border:'1px solid #E6E9EE', background:'#fff', cursor:'pointer' },

  imgBox:{ width:42, height:42, borderRadius:8, background:'#F3F4F6', display:'flex', alignItems:'center', justifyContent:'center', overflow:'hidden' },
  img:{ width:'100%', height:'100%', objectFit:'cover' },
  small:{ fontSize:12, color:'#6B7280' },
  checkbox:{ width:16, height:16, accentColor:'#4F46E5', cursor:'pointer' },
};

export default function StockinReceiving() {
  const navigate = useNavigate();

  // filters
  const [q, setQ] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [onlyToday, setOnlyToday] = useState(true);
  const [status, setStatus] = useState('all'); // all | In Receiving | Blocked | Damaged | Moved | rejected

  // data
  const [rawRows, setRawRows] = useState([]);
  const [enrichedRows, setEnrichedRows] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  // selection
  const [selected, setSelected] = useState(() => new Set());

  // pager
  const [page, setPage] = useState(1);
  const size = 20;

  const clearDates = () => { setDateFrom(''); setDateTo(''); setOnlyToday(false); setPage(1); };

  const load = useCallback(async () => {
    setLoading(true); setErr('');
    try {
      const params = {
        page: 1, size: 1000,
        ...(status !== 'all' && status !== 'rejected' ? { status } : {}),
        ...(onlyToday ? { date_from: todayISO(), date_to: todayISO() } : {}),
        ...(dateFrom ? { date_from: dateFrom } : {}),
        ...(dateTo ? { date_to: dateTo } : {}),
        q: undefined, // we do full search client-side
      };
      const resp = await listReceiving(params);
      const arr  = resp?.data ?? resp ?? [];

      const base = arr.map((r) => ({
        id: r.id,
        // what the row stored
        item_id: r.item_id ?? r.product_id ?? r.variant_id ?? null,

        // prefer product_id from the GRN line (this fixes “wrong product”)
        _product_id: r?.grn_line?.product_id ?? r.product_id ?? null,
        _variant_id: r?.grn_line?.variant_id ?? r.variant_id ?? null,
         _po_line_id: r?.grn_line?.po_line_id ?? null,

        grn_line_id: r.grn_line_id ?? null,
        accepted_qty: Number(r.accepted_qty ?? r.qty ?? 0),

        // location
        location_area_id: r.location_area_id ?? null,
        location_area: r.location_area || null, // { id, name }
        rack_no: r.rack_no || '',
        position_no: r.position_no || '',
        status: r.status || 'In Receiving',
        notes: r.notes || '',
        created_at: r.created_at || r.createdAt || null,

        // line fallbacks for UOM/Color (used if product lacks these)
        _line_uom:
          r?.grn_line?.uom_name || r?.grn_line?.uom || r?.grn_line?.unit || r?.grn_line?.unit_name || '',
        _line_color:
          r?.grn_line?.color || r?.grn_line?.colour || r?.grn_line?.variant_color || r?.grn_line?.item_color || '',

        // include path: grn_line.grn.po_id
        _po_id: r?.grn_line?.grn?.po_id ?? r?.grn_line?.po_id ?? r?.grn?.po_id ?? null,
      }));

      setSelected(new Set()); // clear checks on reload
      setRawRows(base);
      setPage(1);
    } catch (e) {
      setErr(e?.message || 'Failed to load stock in receiving');
      setRawRows([]);
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, onlyToday, status]);

  useEffect(() => { load(); }, [load]);

 // join product + PO (prefer PO line’s color/image/uom)
  useEffect(() => {
    let alive = true;
    (async () => {
 const joined = await Promise.all(
   rawRows.map(async (r) => {
     // get PO first so we can use its product_id safely
     const poh = await ensurePO(r._po_id);
     const pol = poh?.linesById?.get?.(r._po_line_id) || null;
     const productId = r._product_id || pol?.product_id || null;
     const variantId = r._variant_id || pol?.variant_id || null;
     const prod = await ensureProduct(productId, variantId);

  
          // UOM: strictly show what was chosen in PO (sell_uom_id) when present
          let uomLabel = '';
          if (pol?.sell_uom_id) {
            uomLabel = await ensureUomLabel(pol.sell_uom_id, prod.id || fetchId);
          }
          if (!uomLabel) uomLabel = (prod.uom || r._line_uom || '').trim();

          // Color: PO line color -> variant color -> product color -> GRN line fallback
          const colorText = (
            pol?.color ||
            prod.variant_color ||
            prod.color_name ||
            r._line_color ||
            ''
          ).trim();

          // Image: PO line image -> variant image -> product image
          const imgUrl = absImage(pol?.image_url) || prod.variant_image || prod.image || null;

          return {
            ...r,
            _product_name: prod.name,
            _barcode: prod.barcode,
            _code: prod.shortcut_code,
            _dept_id: prod.department_id ?? '',
            _dept: prod.department_name || '',
            _cat_id: prod.category_id ?? '',
            _cat: prod.category_name || '',
            _uom: uomLabel,
            _img: imgUrl,
            _color: colorText,
            _po_number: poh.po_number || '',
            _supplier: poh.supplier_name || '',
            _area_name: r.location_area?.name || '',
          };
        })
      );
      if (!alive) return;
      setEnrichedRows(joined);
    })();
    return () => { alive = false; };
  }, [rawRows]);

  // filter + paginate
  useEffect(() => {
    const needle = q.trim().toLowerCase();

    let list = enrichedRows.filter((r) => {
      if (!needle) return true;
      const hay = [
        r._product_name, r._barcode, r._code,
        r._po_number, r._supplier,
        r._area_name, r.rack_no, r.position_no,
        r.status, r._dept, r._cat, r._color // ← include color in search
      ].map(x => String(x ?? '').toLowerCase());
      return hay.some((h) => h.includes(needle));
    });

    if (status !== 'all') {
      if (status === 'rejected') {
        list = list.filter((r) => ['Blocked', 'Damaged'].includes(String(r.status)));
      } else {
        list = list.filter((r) => String(r.status).toLowerCase() === status.toLowerCase());
      }
    }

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

    list.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));

    const start = (page - 1) * size;
    const slice = list.slice(start, start + size);

    setRows(slice);
  }, [enrichedRows, q, status, dateFrom, dateTo, onlyToday, page]);

  const totalPages = Math.max(1, Math.ceil(
    (enrichedRows
      .filter(r => {
        const k = q.trim().toLowerCase();
        const okSearch = !k || [
          r._product_name, r._barcode, r._code, r._po_number, r._supplier,
          r._area_name, r.rack_no, r.position_no, r.status, r._dept, r._cat, r._color
        ].some(x => String(x ?? '').toLowerCase().includes(k));
        const okStatus = (status === 'all') ||
          (status === 'rejected' ? ['Blocked','Damaged'].includes(String(r.status)) :
           String(r.status).toLowerCase() === status.toLowerCase());
        const from = onlyToday ? todayISO() : dateFrom;
        const to   = onlyToday ? todayISO() : dateTo;
        const d = isoDateOnly(r.created_at);
        const okDate = !(onlyToday || dateFrom || dateTo) ||
          (!!d && (!from || d >= from) && (!to || d <= to));
        return okSearch && okStatus && okDate;
      })
    ).length / size
  ));

  // selection
  const toggleRow = (id) =>
    setSelected(prev => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const allOnPageChecked = rows.length > 0 && rows.every(r => selected.has(r.id));
  const toggleAllOnPage = () =>
    setSelected(prev => {
      const n = new Set(prev);
      if (allOnPageChecked) {
        rows.forEach(r => n.delete(r.id));
      } else {
        rows.forEach(r => n.add(r.id));
      }
      return n;
    });

  const onMoveSelected = () => {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    window.alert(`Move to inventory (batch) for ${ids.length} row(s) — wire this to your API when ready.`);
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

      {/* filters + bulk actions */}
      <div style={S.topBar}>
        {/* search */}
        <div style={{ padding:'0 8px', border:'1px solid #E6E9EE', borderRadius:8, display:'flex', alignItems:'center', gap:8, height:40 }}>
          <Search size={16} color="#6B7280"/>
          <input
            placeholder="Search product / barcode / code / PO / supplier / area / rack / position…"
            value={q}
            onChange={(e)=>{ setQ(e.target.value); setPage(1); }}
            style={{ border:'none', outline:'none', flex:1, fontSize:14 }}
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
            <option value="rejected">Rejected</option>
            <option>Damaged</option>
            <option>Moved</option>
          </select>
        </div>

        {/* bulk move */}
        <div style={{ justifySelf:'end' }}>
          <button
            style={{ ...S.primary, opacity: selected.size ? 1 : 0.6 }}
            disabled={!selected.size}
            onClick={onMoveSelected}
            title={selected.size ? 'Move selected to inventory' : 'Select rows to enable'}
          >
            <Package size={16}/> Move selected to inventory
          </button>
        </div>
      </div>

      {/* table */}
      <div className="ui-card" style={S.card}>
        <div style={S.tableWrap}>
          <table style={S.table}>
            <thead style={S.thead}>
              <tr>
                <th style={{ ...S.th, width: 44, textAlign:'center' }}>
                  <input
                    type="checkbox"
                    style={S.checkbox}
                    checked={allOnPageChecked}
                    onChange={toggleAllOnPage}
                    title="Select all on this page"
                  />
                </th>
                <th style={{ ...S.th, width: 160 }}>PO #</th>
                <th style={{ ...S.th, width: 220 }}>Supplier</th>
                <th style={{ ...S.th, width: 120 }}>Dept</th>
                <th style={{ ...S.th, width: 140 }}>Category</th>
                <th style={{ ...S.th, width: 60 }}>Image</th>
                <th style={{ ...S.th, minWidth: 280 }}>Product</th>
                <th style={{ ...S.th, width: 90 }}>Color</th>{/* NEW */}
                <th style={{ ...S.th, width: 80 }}>UOM</th>
                <th style={{ ...S.th, width: 120, textAlign:'right' }}>Qty</th>
                <th style={{ ...S.th, width: 160 }}>Area</th>
                <th style={{ ...S.th, width: 120 }}>Rack</th>
                <th style={{ ...S.th, width: 120 }}>Position</th>
                <th style={{ ...S.th, width: 120 }}>Status</th>
                <th style={{ ...S.th, width: 180 }}>Received On</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 15 }).map((__, j) => (
                      <td key={j} style={S.td}>
                        <div style={{ height: 14, width: 120, background:'#F3F4F6', borderRadius:4 }} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr><td colSpan={15} style={{ padding: 24, textAlign:'center', color:'#6B7280' }}>No records.</td></tr>
              ) : rows.map((r) => {
                const s = S.statusPill(r.status);
                const label = statusLabel(r.status);
                const checked = selected.has(r.id);
                return (
                  <tr key={r.id} style={{ background: checked ? '#F8FAFF' : undefined }}>
                    <td style={{ ...S.td, textAlign:'center' }}>
                      <input
                        type="checkbox"
                        style={S.checkbox}
                        checked={checked}
                        onChange={() => toggleRow(r.id)}
                        title="Select row"
                      />
                    </td>
                    <td style={S.td}>{r._po_number || '—'}</td>
                    <td style={S.td}>{r._supplier || '—'}</td>
                    <td style={S.td}>{r._dept || (r._dept_id ? `#${r._dept_id}` : '—')}</td>
                    <td style={S.td}>{r._cat || (r._cat_id ? `#${r._cat_id}` : '—')}</td>

                    {/* Image */}
                    <td style={S.td}>
                      <div style={S.imgBox}>
                        {r._img
                          ? <img src={r._img} alt="" style={S.img}/>
                          : <span style={{ ...S.small, fontWeight:700 }}>{String(r._product_name || '').slice(0,1) || '•'}</span>}
                      </div>
                    </td>

                    {/* Product */}
                    <td style={S.td}>
                      <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                        <div>
                          <div style={{ fontWeight:700, maxWidth: 360, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                            {r._product_name || `#${r.item_id}`}
                          </div>
                          <div style={S.small}>
                            {r._code ? `${r._code}` : ''}{r._code && (r._barcode ? ' · ' : '')}{r._barcode || ''}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Color */}
                    <td style={S.td}>{r._color || '—'}</td>

                    {/* UOM */}
                    <td style={S.td}>{r._uom || '—'}</td>

                    <td style={{ ...S.td, textAlign:'right' }}>{(r.accepted_qty ?? 0).toFixed(3)}</td>
                    <td style={S.td}>{r._area_name || (r.location_area_id ? `#${r.location_area_id}` : '—')}</td>
                    <td style={S.td}>{r.rack_no || '—'}</td>
                    <td style={S.td}>{r.position_no || '—'}</td>
                    <td style={S.td}><span style={S.tag(s)}>{label}</span></td>
                    <td style={S.td}>{fmtDateTime(r.created_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* pager */}
        <div style={S.pager}>
          <button
            style={S.pagerBtn}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
          >
            Prev
          </button>
          <div>Page {page} of {totalPages}</div>
          <button
            style={S.pagerBtn}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
          >
            Next
          </button>
        </div>
      </div>

      {err && <div style={{ marginTop: 10, color:'#B91C1C' }}>{err}</div>}
    </div>
  );
}