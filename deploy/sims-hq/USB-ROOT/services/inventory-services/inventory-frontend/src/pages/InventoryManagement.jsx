// services/inventory-services/inventory-frontend/src/pages/InventoryManagement.jsx
import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { Map as MapIcon, List, RefreshCw, Package, X,  Image as ImageIcon} from 'lucide-react';
import {
  getStock as getMgmtStock,
 createTransfer as postMgmtTransfer, // reserved for next step (modal)
 getProduct,
 mediaURL,
  getBreadcrumbs,listLocations as listInvLocations, 
} from '../api.js';
import InventoryMapView from './InventoryMapView.jsx';

/* ---------- styles ---------- */
const S = {
  page: { padding: 20, fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto' },
  top:  { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 },
  title:{ fontSize: 22, fontWeight: 800, flex: 1 },
  btn:  { padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' },
  primary:{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#4F46E5', color: '#fff', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' },

  toolbar:{ display: 'grid', gridTemplateColumns: 'minmax(360px, 0.8fr) auto', gap: 8, marginBottom: 12 },
  searchWrap:{ display: 'flex', alignItems: 'center', gap: 8, border: '1px solid #E6E9EE', borderRadius: 8, padding: '0 10px', height: 40 },
  input:{ border: 'none', outline: 'none', flex: 1, height: 36 },

  card:{ border: '1px solid #E6E9EE', borderRadius: 12, background: '#fff', boxShadow: '0 6px 22px rgba(2,6,23,.06)' },
  tableWrap:{ overflowX: 'auto' },
  table:{ width: '100%', minWidth: 1650, borderCollapse: 'separate', borderSpacing: 0 },
  thead:{ background: '#F9FAFB' },
th:{ padding: '12px 14px', borderBottom: '1px solid #E6E9EE', borderRight: '1px solid #E6E9EE', textAlign: 'center', fontWeight: 800, color: '#334155' },
  td:{ padding: '12px 14px', borderBottom: '1px solid #F3F4F6', borderRight: '1px solid #F3F4F6', verticalAlign: 'top' },
  small:{ fontSize: 12, color: '#6B7280' },

  pager:{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', padding: 12 },
  pagerBtn:{ padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff', cursor: 'pointer' },

  chip:(bg='#EEF2FF', fg='#3730A3')=>({ display:'inline-block', padding:'2px 8px', borderRadius:999, fontSize:12, fontWeight:700, background:bg, color:fg }),

  // product cell
  prodCell:{ display:'grid', gridTemplateColumns:'180px 1fr', gap:16, alignItems:'stretch' },

  // big square image tile (no <img> here)
  thumb:{
    width:'100%',
    minWidth:180,
    minHeight:180,
    aspectRatio:'1 / 1',
    borderRadius:14,
    border:'1px solid #E6E9EE',
    background:'#F3F4F6',
    display:'grid',
    placeItems:'center',
    position:'relative',
    cursor:'pointer',
    overflow:'hidden'
  },
  thumbLabel:{
    position:'absolute',
    inset:0,
    display:'grid',
    placeItems:'center',
    fontWeight:800,
    fontSize:13,
    color:'#111827',
    background:'linear-gradient(0deg, rgba(255,255,255,0.85), rgba(255,255,255,0.85))'
  },

  colorPill:{ display:'inline-flex', alignItems:'center', gap:6, padding:'2px 8px', borderRadius:999, border:'1px solid #E6E9EE', background:'#fff', fontSize:12 },
  locGrid:{ display:'grid', gridTemplateColumns:'repeat(2, minmax(0, 1fr))', gap:6, maxWidth: 280 },

  // big bluish-purple action
  actionBtn:{
    padding:'10px 14px',
    borderRadius:10,
    border:'none',
    background:'linear-gradient(135deg, #6366F1, #7C3AED)',
    color:'#fff', fontWeight:800, cursor:'pointer',
    display:'inline-flex', alignItems:'center', gap:8,
    boxShadow:'0 8px 20px rgba(99,102,241,0.30)',
  },

  code:{ fontFamily:'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace', fontSize:12, color:'#374151' },
};

/* ---------- utils ---------- */
const fmt = (n) => Number(n ?? 0).toFixed(3);
const bucket = (r, key) => Number((r.buckets || {})[key] ?? 0);
const absImage = (src) => {
  if (!src || typeof src !== 'string') return '';
  if (/^https?:\/\//i.test(src)) return src;
  return mediaURL(src.startsWith('/product/media/') ? src.slice('/product/media/'.length) : src);
};

/** barcode (display-only), taller/denser */
function Barcode({ value = '', height = 64 }) {
  const digits = String(value || '').replace(/\D/g, '').split('');
  const unit = 3;
  const gap  = 2;
  const bars = [];
  let x = 0;
  digits.forEach((d) => {
    const w = unit * (1 + (Number(d) % 3)); // 3 / 6 / 9
    bars.push({ x, w }); x += w + gap;
  });
  const width = Math.max(160, x || 160);

  // wrapper width = svg width so the number sits directly under the bars
  return (
    <div title={value} style={{ width, display:'inline-block' }}>
      <svg width={width} height={height} style={{ display:'block' }}>
        <rect x="0" y="0" width={width} height={height} fill="#fff" />
        {bars.map((b, i) => <rect key={i} x={b.x} y="0" width={b.w} height={height} fill="#111827" />)}
      </svg>
      <div style={{ textAlign:'center', marginTop:4, ...S.code }}>{value || '—'}</div>
    </div>
  );
}

/* location block */
function LocationBlock({ r }) {
  return (
    <div style={S.locGrid}>
      <div><span style={S.small}>Floor</span><div><strong>{r.floor_name || '—'}</strong></div></div>
      <div><span style={S.small}>Zone</span><div><strong>{r.zone_name || '—'}</strong></div></div>
         <div><span style={S.small}>Rack</span><div><strong style={{ color:'#B91C1C' }}>{r.rack_name || '—'}</strong></div></div>
     <div><span style={S.small}>Shelf</span><div><strong style={{ color:'#B91C1C' }}>{r.shelf_name || '—'}</strong></div></div>
    </div>
  );
}

/* ---------- product join (cached) ---------- */
const productCache = new Map(); // key: `${pid}|${vid||''}` → details

// location breadcrumb cache
const locationCache = new Map(); // key: shelf/location_id -> { floor_name, zone_name, rack_name, shelf_name }

async function ensureLocationNames(locationId) {
  if (!locationId) return {};
  if (locationCache.has(locationId)) return locationCache.get(locationId);
  try {
    const res = await getBreadcrumbs(locationId);
    const bc = res?.data ?? res ?? [];
    const find = (t) => bc.find((x) => String(x.type).toUpperCase() === t);
    const out = {
      floor_name: find('FLOOR')?.name || '',
      zone_name:  find('ZONE')?.name  || '',
      rack_name:  find('RACK')?.name  || '',
      shelf_name: find('SHELF')?.name || '',
    };
    locationCache.set(locationId, out);
    return out;
  } catch {
    const out = { floor_name:'', zone_name:'', rack_name:'', shelf_name:'' };
    locationCache.set(locationId, out);
    return out;
  }
}

async function ensureProduct(pid, vid = null) {
  if (!pid) return {};
  const key = `${pid}|${vid ?? ''}`;
  if (productCache.has(key)) return productCache.get(key);

  try {
    let r = await getProduct(pid, { params: { include: 'variants' } });
    const p = r?.data ?? r ?? {};
    const variants = Array.isArray(p.variants) ? p.variants : [];
    const v = vid != null ? variants.find(x => Number(x?.id) === Number(vid)) : null;

    const out = {
      id: p.id ?? pid,
      name: p.name || p.product_name || `#${pid}`,
      barcode: p.barcode || p.ean || p.upc || '',
      sku: p.sku || p.code || p.shortcut_code || '',
      department_name: p.department_name || p.department?.name || '',
      category_name: p.category_name || p.category?.name || '',
      depth: p.depth ?? p.product_depth ?? null,
      color_name: v?.colour || v?.color || v?.description || p.color_name || '',
      color_hex: v?.color_hex || p.color_hex || undefined,
      image_url: absImage(v?.image_url || v?.image_key || p.image_url || p.thumbnail || p.image_key || ''),
    };

    productCache.set(key, out);
    return out;
  } catch {
    const out = {
      id: pid,
      name: `#${pid}`,
      barcode: '',
      sku: '',
      department_name: '',
      category_name: '',
      depth: null,
      color_name: '',
      color_hex: undefined,
      image_url: '',
    };
    productCache.set(key, out);
    return out;
  }
}

// image viewer (loads image only when opened)
const useImageViewer = () => {
  const [viewer, setViewer] = React.useState({ open:false, url:'', title:'' });
  const open = (url, title='') => setViewer({ open:true, url, title });
  const close = () => setViewer({ open:false, url:'', title:'' });
  return { viewer, open, close };
};

export default function InventoryManagement() {
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [baseRows, setBaseRows] = useState([]);
  const [rows, setRows] = useState([]); // enriched
  const [showMap, setShowMap] = useState(false);
  const { viewer: imgViewer, open: openImg, close: closeImg } = useImageViewer();

  // pager
  const [page, setPage] = useState(1);
  const size = 25;

  const load = useCallback(async () => {
    setLoading(true); setErr('');
    try {
      const resp = await getMgmtStock({ q, limit: 1000 });
      const arr = Array.isArray(resp) ? resp : (resp?.rows || resp?.data?.rows || resp?.data || []);
      setBaseRows(Array.isArray(arr) ? arr : []);
      setPage(1);
    } catch (e) {
      setErr(e?.message || 'Failed to load stock');
      setBaseRows([]);
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => { load(); }, [load]);

  // join product details
  useEffect(() => {
    let alive = true;
    (async () => {
  const joined = await Promise.all(
        baseRows.map(async (r) => {
          const [p, loc] = await Promise.all([
            ensureProduct(r.product_id, r.variant_id),
            ensureLocationNames(r.location_id),
          ]);
          return {
            ...r,
            product_name: r.product_name || p.name,
            barcode: r.barcode || p.barcode,
            sku: r.sku || p.sku,
            category_name: r.category_name || p.category_name,
            department_name: r.department_name || p.department_name,
            depth: r.depth ?? p.depth,
            color_name: r.color_name || p.color_name,
            color_hex: r.color_hex || p.color_hex,
            image_url: r.image_url || p.image_url,
            // filled from breadcrumbs when backend only gives location_id
            floor_name:  r.floor_name  || loc.floor_name,
            zone_name:   r.zone_name   || loc.zone_name,
            rack_name:   r.rack_name   || loc.rack_name,
            shelf_name:  r.shelf_name  || loc.shelf_name,
          };
        })
      );
      if (alive) setRows(joined);
    })();
    return () => { alive = false; };
  }, [baseRows]);

  // filter + paginate
  const filtered = useMemo(() => {
    const k = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (!k) return true;
      const hay = [
        r.product_name, r.variant_name, r.color_name, r.barcode, r.sku,
        r.category_name, r.department_name,
        r.floor_name, r.zone_name, r.rack_name, r.shelf_name
      ].map(x => String(x || '').toLowerCase());
      return hay.some(h => h.includes(k));
    });
  }, [rows, q]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / size));
  const pageRows = filtered.slice((page - 1) * size, (page - 1) * size + size);

  return (
    <div style={S.page}>
      {/* Top bar */}
      <div style={S.top}>
        <div style={S.title}>Inventory Management</div>
        <button style={S.btn} onClick={load} title="Reload">
          <RefreshCw size={16}/> Reload
        </button>
        <button style={S.primary} onClick={() => setShowMap(true)} title="Open Map View">
          <MapIcon size={16}/> Map View
        </button>
      </div>

      {/* Filters */}
      <div style={S.toolbar}>
        <div style={S.searchWrap}>
          <List size={16} color="#6B7280"/>
          <input
            style={S.input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search product / barcode / SKU / department / category / location…"
          />
        </div>
        <div style={{ justifySelf: 'end', display: 'flex', gap: 8 }} />
      </div>

      {/* Table */}
      <div style={S.card}>
        <div style={S.tableWrap}>
          <table style={S.table}>
            <thead style={S.thead}>
             <tr>
  <th style={{ ...S.th, minWidth:200 }}>Product</th>
  <th style={{ ...S.th, width: 120 }}>Color</th>
  <th style={{ ...S.th, minWidth: 120 }}>Location</th>
  <th style={{ ...S.th, width: 170, textAlign:'center' }}>Sellable Qty</th>
  <th style={{ ...S.th, width: 200, textAlign:'center' }}>Non-sellable Qty</th>
  <th style={{ ...S.th, width: 320, textAlign:'center' }}>Overview</th>
  <th style={{ ...S.th, width: 170, textAlign:'center' }}>Action</th>
</tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 7 }).map((__, j) => (
                      <td key={j} style={S.td}>
                        <div style={{ height: 14, width: 160, background:'#F3F4F6', borderRadius:4 }} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : pageRows.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: 24, textAlign: 'center', color: '#6B7280' }}>
                    No stock records.
                  </td>
                </tr>
              ) : (
                pageRows.map((r, i) => (
                  <tr key={`${r.product_id}-${r.variant_id}-${r.location_id}-${i}`}>
                    {/* Product (big image tile + details) */}
                    <td style={S.td}>
                      <div style={S.prodCell}>
                        {/* No <img> here; click to view and load */}
                     <div
  style={S.thumb}
  role="button"
  title={r.image_url ? 'View image' : 'No image'}
  onClick={() => { if (r.image_url) openImg(r.image_url, r.product_name || `#${r.product_id}`); }}
>
  <div style={S.thumbLabel}>
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:6 }}>
      <ImageIcon size={28}/>
      <span>View image</span>
    </div>
  </div>
</div>
<div>
  <div style={{ fontWeight: 900, fontSize: 20, lineHeight: '24px' }}>
    {r.product_name || `#${r.product_id}`}
  </div>

  {/* Department · Category · Depth */}
                          <div style={{ ...S.small, marginTop: 4, fontSize: 13.5 }}>
                            {r.department_name ? <>Department: <strong>{r.department_name}</strong></> : <>Department: —</>}
{' · '}
{r.category_name ? <>Category: <strong>{r.category_name}</strong></> : <>Category: —</>}
                            {r.depth != null && <> {' · '}Depth: <strong>{r.depth}</strong></>}
                          </div>

                          {/* SKU + Barcode */}
                          <div style={{ display:'grid', gridTemplateColumns:'minmax(0,1fr)', gap:8, marginTop:8 }}>
                            {r.sku && (
                              <div style={{ ...S.code, background:'#F9FAFB', padding:'3px 8px', borderRadius:8, width:'fit-content' }}>
                                SKU: {r.sku}
                              </div>
                            )}
                            <div style={{ maxWidth: 380 }}>
                              <Barcode value={r.barcode} height={64} />
                            </div>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Color column */}
                    <td style={S.td}>
                      {r.color_name ? (
                        <span style={S.colorPill}>
                          <span style={{
                            width:12, height:12, borderRadius:999,
                            background: r.color_hex || '#334155', display:'inline-block', border:'1px solid #E5E7EB'
                          }} />
                          <strong>{r.color_name}</strong>
                        </span>
                      ) : '—'}
                    </td>

                    {/* Location details */}
                    <td style={S.td}><LocationBlock r={r} /></td>

                    {/* Sellable / Non-sellable */}
                    <td style={{ ...S.td, textAlign:'right' }}>{fmt(r.on_hand_nos)}</td>
                    <td style={{ ...S.td, textAlign:'right' }}>{fmt(r.offhand_nos)}</td>

                    {/* Overview (buckets) */}
                    <td style={S.td}>
                      <div style={{ display:'flex', gap: 6, flexWrap:'wrap' }}>
                        <span style={S.chip('#ECFDF5','#047857')}>NORMAL: {bucket(r,'NORMAL')}</span>
                        <span style={S.chip('#FEF3C7','#92400E')}>DAMAGED: {bucket(r,'DAMAGED')}</span>
                        <span style={S.chip('#FEE2E2','#991B1B')}>REJECTED: {bucket(r,'REJECTED')}</span>
                        <span style={S.chip('#E5E7EB','#374151')}>DEAD: {bucket(r,'DEAD')}</span>
                      </div>
                    </td>

                    {/* Action */}
                    <td style={{ ...S.td, textAlign:'right' }}>
                      <button
                        style={S.actionBtn}
                        title="Transfer this stock"
                        onClick={() => alert('Transfer modal coming next ✨')}
                      >
                        <Package size={16}/> Transfer
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* pager */}
        <div style={S.pager}>
          <button
            style={S.pagerBtn}
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page <= 1}
          >
            Prev
          </button>
          <div>Page {page} of {totalPages}</div>
          <button
            style={S.pagerBtn}
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
          >
            Next
          </button>
        </div>
      </div>

      {err && <div style={{ marginTop: 10, color:'#B91C1C' }}>{err}</div>}

      {/* Image viewer (loads only on demand) */}
      {imgViewer.open && (
        <div style={{ position:'fixed', inset:0, background:'rgba(17,24,39,0.60)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1100 }}>
          <div style={{ background:'#fff', borderRadius:12, border:'1px solid #E6E9EE', boxShadow:'0 12px 40px rgba(2,6,23,0.25)', maxWidth:'92vw', maxHeight:'88vh', overflow:'auto' }}>
            <div style={{ display:'flex', alignItems:'center', padding:10, borderBottom:'1px solid #F3F4F6' }}>
              <strong style={{ fontSize:16 }}>{imgViewer.title || 'Image'}</strong>
              <div style={{ flex:1 }} />
              <button style={S.btn} onClick={closeImg}><X size={16}/> Close</button>
            </div>
            <div style={{ padding:12 }}>
              {/* actual image load happens only here */}
              <img src={imgViewer.url} alt={imgViewer.title || ''} style={{ maxWidth:'90vw', maxHeight:'80vh', display:'block' }} />
            </div>
          </div>
        </div>
      )}

      {/* Map overlay */}
      {showMap && (
        <div style={{
          position:'fixed', inset:0, background:'rgba(17,24,39,0.40)',
          display:'flex', alignItems:'center', justifyContent:'center', zIndex: 1000
        }}>
          <div style={{ width:'96vw', height:'88vh', background:'#fff', borderRadius: 12, overflow:'hidden', border:'1px solid #E6E9EE', boxShadow:'0 12px 40px rgba(2,6,23,0.25)' }}>
            <div style={{ display:'flex', alignItems:'center', padding:10, borderBottom:'1px solid #F3F4F6' }}>
              <strong style={{ fontSize:16 }}>Inventory Map</strong>
              <div style={{ flex:1 }} />
              <button style={S.btn} onClick={() => setShowMap(false)}>
                <X size={16}/> Close
              </button>
            </div>
            <div style={{ height:'calc(100% - 48px)' }}>
              <InventoryMapView onClose={() => setShowMap(false)} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}