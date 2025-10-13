// services/inventory-services/inventory-frontend/src/pages/InventoryManagement.jsx
import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { Map as MapIcon, List, RefreshCw, Package, X, Image as ImageIcon, PlusCircle, Trash2 } from 'lucide-react';
import {
  getStock as getMgmtStock,
  createTransfer as postMgmtTransfer,
  createStatusChange as postChangeStatus,
  getProduct,
  mediaURL,
  getBreadcrumbs, listLocations as listInvLocations, 
  uploadInventoryMedia,
  removeDamaged as postRemoveDamaged,
  evaluateInventoryRules as evalRules,
} from '../api.js';
import InventoryMapView from './InventoryMapView.jsx';
import InventoryManualAdd from './InventoryManualAdd.jsx';
import InventoryRemoveSock from './InventoryRemoveSock.jsx';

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
 // --- small helper to unwrap arrays coming from api.js ---
 // --- small helper to unwrap arrays coming from api.js ---
const pickArr = (r) => {
  if (Array.isArray(r)) return r;
  if (Array.isArray(r?.data)) return r.data;
  if (Array.isArray(r?.rows)) return r.rows;
  if (Array.isArray(r?.data?.rows)) return r.data.rows;
  if (Array.isArray(r?.data?.data)) return r.data.data;
  return [];
};

 // --- transfer modal styles ---
 S.txBackdrop = { position:'fixed', inset:0, background:'rgba(17,24,39,0.55)', display:'grid', placeItems:'center', zIndex:1200 };
 S.txCard     = { width:'min(900px, 95vw)', maxHeight:'85vh', background:'#fff', border:'1px solid #E6E9EE',
                  borderRadius:14, boxShadow:'0 18px 50px rgba(2,6,23,.35)', display:'grid',
                  gridTemplateRows:'auto 1fr auto', overflow:'hidden' };
 S.txHeader   = { padding:'12px 16px', borderBottom:'1px solid #E6E9EE', display:'flex', alignItems:'center', gap:10 };
 S.txTitle    = { fontWeight:900, fontSize:16 };
 S.txBody     = { padding:14, overflow:'auto', display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 };
 S.txCol      = { border:'1px solid #F3F4F6', borderRadius:10, padding:12, background:'#fff' };
 S.txFooter   = { padding:12, borderTop:'1px solid #E6E9EE', display:'flex', gap:10, justifyContent:'flex-end' };
 S.inputSm    = { width:'100%', height:36, border:'1px solid #E6E9EE', borderRadius:8, padding:'0 10px', outline:'none' };
 S.selectSm   = { width:'100%', height:36, border:'1px solid #E6E9EE', borderRadius:8, padding:'0 10px', background:'#fff' };
 S.radioRow   = { display:'flex', gap:10, flexWrap:'wrap', alignItems:'center' };
 S.help       = { fontSize:12, color:'#6B7280' };
 S.btnDanger  = { ...S.btn, borderColor:'#ef4444', color:'#ef4444' };
S.csCard   = { width:'min(420px, 94vw)', background:'#fff', border:'1px solid #E6E9EE',
               borderRadius:12, boxShadow:'0 12px 40px rgba(2,6,23,0.25)',
               overflow:'hidden', display:'grid', gridTemplateRows:'auto 1fr auto' };
S.csHeader = { padding:'10px 12px', borderBottom:'1px solid #F3F4F6',
               display:'flex', alignItems:'center', gap:10 };
S.csTitle  = { fontWeight:900, fontSize:15 };
S.csBody   = { padding:12, display:'grid', gap:10 };
S.csFooter = { padding:10, borderTop:'1px solid #F3F4F6',
               display:'flex', gap:10, justifyContent:'flex-end' };

const fmt = (n) => Number(n ?? 0).toFixed(3);
const bucket = (r, key) => Number((r.buckets || {})[key] ?? 0);
const absImage = (src) => {
  if (!src || typeof src !== 'string') return '';
  if (/^https?:\/\//i.test(src)) return src;
  return mediaURL(src.startsWith('/product/media/') ? src.slice('/product/media/'.length) : src);
};

// Hover / active micro-interaction for the bucket chips
const CHIP_HOVER_CSS = `
  .chipBtn {
    cursor: pointer;
    transition: transform .16s ease, box-shadow .16s ease, filter .16s ease;
    will-change: transform;
  }
  .chipBtn:hover {
    transform: translateY(-1px) scale(1.03);
    box-shadow: 0 6px 16px rgba(2,6,23,.12);
    filter: saturate(1.05);
  }
  .chipBtn:active {
    transform: translateY(0) scale(.98);
    box-shadow: none;
    filter: none;
  }
`;

const keyPV = (p, v) => `${p}|${v ?? ''}`;
const fmtISODate = (d) => {
  const dt = new Date(d);
  return Number.isNaN(dt) ? '—' : dt.toISOString().slice(0, 10);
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
    const F = find('FLOOR'), Z = find('ZONE'), R = find('RACK'), S = find('SHELF');
    const out = {
      floor_id: F?.id ?? null,   floor_name: F?.name || '',
      zone_id:  Z?.id ?? null,   zone_name:  Z?.name || '',
      rack_id:  R?.id ?? null,   rack_name:  R?.name || '',
      shelf_id: S?.id ?? null,   shelf_name: S?.name || '',
    };
    locationCache.set(locationId, out);
    return out;
  } catch {
    const out = {
      floor_id:null, zone_id:null, rack_id:null, shelf_id:null,
      floor_name:'', zone_name:'', rack_name:'', shelf_name:''
    };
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

function ChangeStatusMini({
  open, onClose, row, fromStatus,
  toStatus, setToStatus,
  qty, setQty, maxAvail,
  reason, setReason,
  submitting, error, onSubmit
}) {
  if (!open) return null;
  const options = ['NORMAL','DAMAGED'].filter(s => s !== fromStatus);
  return (
    <div style={S.txBackdrop} onMouseDown={onClose}>
      <div style={S.csCard} onMouseDown={(e)=>e.stopPropagation()}>
        <div style={S.csHeader}>
          <div style={S.csTitle}>Change Status</div>
          <div style={{flex:1}} />
          <button style={S.btn} onClick={onClose}><X size={16}/> Close</button>
        </div>
        <div style={S.csBody}>
          <div>
            <div style={S.small}>Product</div>
            <div><strong>{row?.product_name || `#${row?.product_id}`}</strong></div>
            <div style={{...S.small, marginTop:4}}>Current: <strong>{fromStatus}</strong></div>
          </div>

          <label>
            <div style={S.small}>Quantity (max {maxAvail})</div>
            <input
              type="number" min="0" step="0.001"
              value={qty} onChange={(e)=> setQty(e.target.value)}
              style={S.inputSm}
            />
          </label>

          <label>
            <div style={S.small}>Change to</div>
            <select
              style={S.selectSm}
              value={toStatus}
              onChange={(e)=> setToStatus(e.target.value)}
            >
              <option value="">Select…</option>
              {options.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>

          <label>
            <div style={S.small}>Reason</div>
            <input
              value={reason}
              onChange={(e)=> setReason(e.target.value)}
              placeholder="Short reason"
              style={S.inputSm}
            />
          </label>

          {error && <div style={{ color:'#B91C1C' }}>{error}</div>}
        </div>
        <div style={S.csFooter}>
          <button style={S.btn} onClick={onClose} disabled={submitting}>Cancel</button>
          <button
            style={S.primary}
            onClick={onSubmit}
            disabled={submitting || !toStatus || !qty || Number(qty) <= 0}
          >
            {submitting ? 'Saving…' : 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* choose action (only for DAMAGED chip) */
function ChooseActionMini({ open, onClose, onChangeStatus, onRemoveDamaged }) {
  if (!open) return null;
  return (
    <div style={S.txBackdrop} onMouseDown={onClose}>
      <div style={S.csCard} onMouseDown={(e)=>e.stopPropagation()}>
        <div style={S.csHeader}>
          <div style={S.csTitle}>What would you like to do?</div>
          <div style={{flex:1}} />
          <button style={S.btn} onClick={onClose}><X size={16}/> Close</button>
        </div>
        <div style={{ ...S.csBody, gap:12 }}>
          <button style={S.primary} onClick={onChangeStatus}>
            Change status
          </button>
          <button style={S.btnDanger} onClick={onRemoveDamaged} title="Write off from DAMAGED">
            Remove damaged (scrap)
          </button>
        </div>
      </div>
    </div>
  );
}

/* remove damaged (qty + reason required; image URL optional for now) */
 function RemoveDamagedMini({
   open, onClose, row,
   qty, setQty, maxAvail,
   reason, setReason,
   attachmentFile, setAttachmentFile,
   previewUrl, setPreviewUrl,
   submitting, error, onSubmit
 }) {
  if (!open) return null;
  return (
    <div style={S.txBackdrop} onMouseDown={onClose}>
      <div style={S.csCard} onMouseDown={(e)=>e.stopPropagation()}>
        <div style={S.csHeader}>
          <div style={S.csTitle}>Remove Damaged (SCRAP)</div>
          <div style={{flex:1}} />
          <button style={S.btn} onClick={onClose}><X size={16}/> Close</button>
        </div>
        <div style={S.csBody}>
          <div>
            <div style={S.small}>Product</div>
            <div><strong>{row?.product_name || `#${row?.product_id}`}</strong></div>
            <div style={{...S.small, marginTop:4}}>Source bucket: <strong>DAMAGED</strong></div>
          </div>

          <label>
            <div style={S.small}>Quantity to remove (max {maxAvail})</div>
            <input
              type="number" min="0" step="0.001"
              value={qty} onChange={(e)=> setQty(e.target.value)}
              style={S.inputSm}
            />
          </label>

          <label>
            <div style={S.small}>Reason (required)</div>
            <input
              value={reason}
              onChange={(e)=> setReason(e.target.value)}
              placeholder="Short reason e.g. expired, broken, etc."
              style={S.inputSm}
            />
          </label>

 <label>
   <div style={S.small}>Attachment (required: JPG/PNG/WEBP/HEIC/PDF)</div>
   <input
     type="file"
     accept="image/*,application/pdf"
   onChange={(e) => {
   const f = e.target.files?.[0] || null;
  setAttachmentFile(f);
       // simple preview for images
       try { if (previewUrl) URL.revokeObjectURL(previewUrl); } catch {}
       setPreviewUrl(f && f.type.startsWith('image/') ? URL.createObjectURL(f) : '');
     }}
     style={S.inputSm}
   />
   {attachmentFile ? (
     <div style={{ ...S.help, marginTop:6 }}>
      Selected: <strong>{attachmentFile.name}</strong>
       {previewUrl && (
         <div style={{ marginTop:8 }}>
           <img src={previewUrl} alt="preview" style={{ maxWidth: '100%', maxHeight: 160 }} />
         </div>
       )}
     </div>
   ) : (
     <div style={{ ...S.help, marginTop:6 }}>Please attach a photo or PDF.</div>
   )}
 </label>

          {error && <div style={{ color:'#B91C1C' }}>{error}</div>}
        </div>
        <div style={S.csFooter}>
          <button style={S.btn} onClick={onClose} disabled={submitting}>Cancel</button>
          <button
            style={S.primary}
            onClick={onSubmit}
            disabled={submitting || !qty || Number(qty) <= 0 || !String(reason || '').trim() || !attachmentFile}
            title={!String(reason || '').trim() ? 'Reason is required' : 'Write off from DAMAGED'}
          >
            {submitting ? 'Saving…' : 'Remove damaged'}
          </button>
        </div>
      </div>
    </div>
  );
}

function TransferModal({
   open, onClose, row, onSubmit,
   buckets, // { NORMAL, DAMAGED, DEAD } numbers from the selected row
   rackQ, setRackQ, rackBusy, rackResults, onSearchRack,
   rackSel, setRackSel, shelfOpts, shelfSel, setShelfSel,
   txBucket, setTxBucket, txQty, setTxQty, submitting, error
 }) {
   if (!open) return null;
   const maxForBucket = (code) => Number(buckets?.[code] ?? 0);
   return (
     <div style={S.txBackdrop} onMouseDown={onClose}>
       <div style={S.txCard} onMouseDown={(e)=>e.stopPropagation()}>
         <div style={S.txHeader}>
           <div style={S.txTitle}>
             Transfer: <span style={{fontWeight:700}}>{row?.product_name || `#${row?.product_id}`}</span>
           </div>
           <div style={{flex:1}}/>
           <button style={S.btn} onClick={onClose}><X size={16}/> Close</button>
         </div>

         <div style={S.txBody}>
           {/* LEFT: Rack search + results */}
           <div style={S.txCol}>
             <div style={{ fontWeight:800, marginBottom:6 }}>Find rack</div>
             <input
               value={rackQ}
               onChange={(e)=> setRackQ(e.target.value)}
               
               placeholder="Type rack code/name and press Enter"
               style={S.inputSm}
             />
           <div style={{ ...S.help, marginTop:6 }}>
  Results update as you type. Pick a rack to see its shelves on the right.
</div>
             <div style={{ marginTop:10, maxHeight:260, overflow:'auto', border:'1px solid #F3F4F6', borderRadius:10 }}>
               {rackBusy ? (
                 <div style={{ padding:10, color:'#6B7280' }}>Searching…</div>
               ) : rackResults.length === 0 ? (
                 <div style={{ padding:10, color:'#6B7280' }}>No racks.</div>
               ) : rackResults.map((rk) => (
                 <div
                   key={rk.id}
                   role="button"
                   onClick={()=> setRackSel(rk)}
                   style={{
                     padding:'8px 10px',
                     borderBottom:'1px solid #F3F4F6',
                     background: rackSel?.id===rk.id ? '#EEF2FF' : '#fff',
                     cursor:'pointer'
                   }}
                   title={rk.full_code || rk.name}
                 >
                   <strong>{rk.name || rk.full_code || `Rack #${rk.id}`}</strong>
                 </div>
               ))}
             </div>
           </div>

          {/* RIGHT: Shelf picker + bucket + qty */}
           <div style={S.txCol}>
           <div style={{ fontWeight:800, marginBottom:6 }}>Destination shelf</div>

{(shelfOpts && shelfOpts.length > 0) ? (
  <>
    <select
      style={S.selectSm}
      value={shelfSel?.id || ''}
      onChange={(e)=> setShelfSel(shelfOpts.find(s => String(s.id)===e.target.value) || null)}
    >
      <option value="">Select shelf…</option>
      {shelfOpts.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name || s.full_code || `Shelf #${s.id}`}
        </option>
      ))}
    </select>
    <div style={{ ...S.help, marginTop:6 }}>
      Choose from shelves under the selected rack (includes the current shelf).
    </div>
  </>
) : rackSel ? (
  <div style={{ padding:'8px 10px', border:'1px dashed #E5E7EB', borderRadius:8, color:'#6B7280' }}>
    This rack has no shelves.
  </div>
) : (
  <div style={{ padding:'8px 10px', border:'1px dashed #E5E7EB', borderRadius:8, color:'#6B7280' }}>
    Pick a rack to see its shelves.
  </div>
)}

             <div style={{ fontWeight:800, marginTop:14, marginBottom:6 }}>Bucket</div>
             <div style={S.radioRow}>
              {['NORMAL','DAMAGED'].map((code) => {
                 const avail = maxForBucket(code);
                 return (
                   <label key={code} style={{ display:'inline-flex', alignItems:'center', gap:8, padding:'6px 10px',
                                              border:'1px solid #E6E9EE', borderRadius:999, background: avail? '#fff':'#F3F4F6' }}>
                     <input
                       type="radio"
                       name="txBucket"
                       value={code}
                       checked={txBucket===code}
                       onChange={()=> setTxBucket(code)}
                       disabled={!avail}
                     />
                     <span style={{ fontWeight:800 }}>{code}</span>
                     <span style={S.help}>({avail})</span>
                   </label>
                 );
               })}
             </div>

             <div style={{ fontWeight:800, marginTop:14, marginBottom:6 }}>Quantity</div>
             <input
               type="number"
               min="0"
               step="0.001"
               placeholder="Enter qty to transfer"
               value={txQty}
               onChange={(e)=> setTxQty(e.target.value)}
               style={S.inputSm}
             />
             <div style={{ ...S.help, marginTop:6 }}>
               Max allowed for selected bucket: <strong>{maxForBucket(txBucket)}</strong>
             </div>

             {error && <div style={{ marginTop:10, color:'#B91C1C' }}>{error}</div>}
           </div>
         </div>

        <div style={S.txFooter}>
           <button style={S.btn} onClick={onClose} disabled={submitting}>Cancel</button>
           <button
  style={S.primary}
  onClick={onSubmit}
  disabled={
    submitting ||
    !shelfSel ||
    String(shelfSel?.id) === String(row?.shelf_id ?? row?.location_id)
  }
  title={
    !shelfSel
      ? 'Pick a destination shelf'
      : String(shelfSel?.id) === String(row?.location_id)
        ? 'From and To cannot be the same'
        : 'Submit transfer'
  }
>
  {submitting ? 'Submitting…' : 'Submit transfer'}
</button>
         </div>
       </div>
     </div>
   );
 }




export default function InventoryManagement() {

  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [baseRows, setBaseRows] = useState([]);
  const [rows, setRows] = useState([]); // enriched
  const [showMap, setShowMap] = useState(false);
  const { viewer: imgViewer, open: openImg, close: closeImg } = useImageViewer();

  // ===== Transfer modal state =====
const [txOpen, setTxOpen]             = useState(false);
const [txRow, setTxRow]               = useState(null);

const [rackQ, setRackQ]               = useState('');
const [rackBusy, setRackBusy]         = useState(false);
const [rackResults, setRackResults]   = useState([]);
const [rackSel, setRackSel]           = useState(null);

const [shelfOpts, setShelfOpts]       = useState([]);
const [shelfSel, setShelfSel]         = useState(null);

const [txBucket, setTxBucket]         = useState('NORMAL');   // NORMAL | DAMAGED | REJECTED | DEAD
const [txQty, setTxQty]               = useState('');
const [txSubmitting, setTxSubmitting] = useState(false);
const [txError, setTxError]           = useState('');
const [txIdemKey, setTxIdemKey]       = useState(null);

const [showManualAdd, setShowManualAdd] = useState(false);
const [showRemove,    setShowRemove]    = useState(false);
const [showChange,    setShowChange]    = useState(false);

// ===== Change Status mini modal state =====
const [csOpen, setCsOpen]           = useState(false);
const [csQty, setCsQty]             = useState('');
const [csToStatus, setCsToStatus]   = useState('');
const [csReason, setCsReason]       = useState('');
const [csSubmitting, setCsSubmitting] = useState(false);
const [csError, setCsError]         = useState('');

// ===== Choose action + Remove Damaged state =====
const [chooseOpen, setChooseOpen]   = useState(false);
const [rdOpen, setRdOpen]           = useState(false);
const [rdQty, setRdQty]             = useState('');
const [rdReason, setRdReason]       = useState('');
const [rdFile, setRdFile]           = useState(null);
const [rdPreview, setRdPreview]     = useState(''); // optional image preview
const [rdSubmitting, setRdSubmitting] = useState(false);
const [rdError, setRdError]         = useState('');


const [deadMap, setDeadMap] = useState(new Map());

// handle chip click → open *small* Change Status popup
const handleChipClick = (row, fromStatus) => {
  const max = bucket(row, fromStatus);
  if (!max) return; // no available qty

  const newKey = (window.crypto?.randomUUID?.() || `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  setTxIdemKey(newKey);
  setTxRow({ ...row, fromStatus });

  if (fromStatus === 'DAMAGED') {
    // Show “Change status” vs “Remove damaged” choice
    setRdQty(String(max));     // default to all available (user can change)
    setRdReason('');
    setRdFile(null);
    setRdPreview('');
    setChooseOpen(true);
    return;
  }

  // Default: open Change Status mini modal
  setCsError('');
  setCsReason('');
  setCsQty(String(max));
  const firstOther = ['NORMAL','DAMAGED'].find(s => s !== fromStatus) || '';
  setCsToStatus(firstOther);
  setCsOpen(true);
};



// available counts per bucket for a row (REJECTED removed; OTHER only for display)
const bucketsForRow = (row) => ({
  NORMAL: Number((row?.buckets || {}).NORMAL ?? row?.on_hand_nos ?? 0),
  DAMAGED: Number((row?.buckets || {}).DAMAGED ?? 0),
  DEAD: Number((row?.buckets || {}).DEAD ?? 0),
  OTHER: Number((row?.buckets || {}).OTHER ?? 0), // not transferable; just for info
});

// open/close modal
const openTransfer = (row) => {
  setTxRow(row);
  setTxOpen(true);
  setTxError('');
  setRackQ(row?.rack_name || '');
  setRackResults([]);
  setRackSel(null);
  setShelfOpts([]); setShelfSel(null);

// pick first non-zero bucket by default (REJECTED removed)
const picks = ['NORMAL','DAMAGED'];
  const first = picks.find((b) => Number((row?.buckets||{})[b] ?? (b==='NORMAL'? row?.on_hand_nos : 0)) > 0) || 'NORMAL';
    setTxBucket(first);
  setTxQty('');

  // create an idempotency key once per modal open
  const newKey = (window.crypto && window.crypto.randomUUID)
    ? window.crypto.randomUUID()
    : `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  setTxIdemKey(newKey);
};
const closeTransfer = () => {
  setTxOpen(false);
  setTxRow(null);
  setTxIdemKey(null);
};

// cache all racks once for snappy live search
const allRacksRef = React.useRef(null);

const ensureAllRacks = async () => {
  if (allRacksRef.current) return allRacksRef.current;
  const res = await listInvLocations({ type: 'RACK', active: 'true', limit: 5000 });
  allRacksRef.current = pickArr(res);
  return allRacksRef.current;
};

const onSearchRack = useCallback(async () => {
  setRackBusy(true); setTxError('');
  try {
    const list = await ensureAllRacks();
    const ql = (rackQ || '').toLowerCase();
    const filtered = ql
      ? list.filter(rk => String(rk.full_code || rk.code || rk.name || '')
            .toLowerCase().includes(ql))
      : list;
    setRackResults(filtered.slice(0, 100)); // cap results for UI
  } catch (e) {
    setTxError(e?.message || 'Failed to search racks');
  } finally {
    setRackBusy(false);
  }
}, [rackQ]);

// live search while typing (debounced)
useEffect(() => {
  if (!txOpen) return;
  const t = setTimeout(() => { onSearchRack(); }, 200);
  return () => clearTimeout(t);
}, [rackQ, txOpen, onSearchRack]);

// when opening the modal, pre-load and pre-filter once
useEffect(() => {
  if (!txOpen) return;
  (async () => { try { await onSearchRack(); } catch {} })();
}, [txOpen, onSearchRack]);

useEffect(() => {
  if (!txOpen || rackSel || !txRow?.rack_name) return;
  const hit = rackResults.find(r =>
    String(r.name || r.full_code || '').toLowerCase() ===
    String(txRow.rack_name).toLowerCase()
  );
  if (hit) setRackSel(hit);
}, [txOpen, rackResults, rackSel, txRow]);

// when the modal opens, prefer selecting the rack by ID (more reliable than name)
useEffect(() => {
  if (!txOpen || rackSel || !txRow?.rack_id) return;
  (async () => {
    try {
      const list = await ensureAllRacks();
      const hit = list.find(r => Number(r.id) === Number(txRow.rack_id));
      if (hit) setRackSel(hit);
    } catch {}
  })();
}, [txOpen, rackSel, txRow?.rack_id]);

// when rack changes, load its shelves
useEffect(() => {
  if (!rackSel?.id) { setShelfOpts([]); setShelfSel(null); return; }
  (async () => {
    try {
      const res = await listInvLocations({ parent_id: rackSel.id, type:'SHELF', active:'true', limit:500 });
      const arr = pickArr(res);
      setShelfOpts(arr);
      // preselect current shelf if present
      const pre = arr.find(s => Number(s.id) === Number(txRow?.shelf_id ?? txRow?.location_id)) || arr[0] || null;
      setShelfSel(pre);
    } catch (e) {
      setTxError(e?.message || 'Failed to load shelves');
    }
  })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [rackSel]);


const submitChangeStatus = async () => {
  if (!txRow) return;
  const from = txRow.fromStatus;
  const max = bucket(txRow, from) || 0;
  const qty = Number(csQty || 0);

  if (!qty || qty <= 0)  { setCsError('Enter a quantity > 0'); return; }
  if (qty > max)         { setCsError(`Max available in ${from}: ${max}`); return; }
  if (!csToStatus)       { setCsError('Pick a new status'); return; }
  if (!csReason.trim())  { setCsError('Enter a reason'); return; }

  setCsSubmitting(true); setCsError('');
  try {
    const idem = txIdemKey || (window.crypto?.randomUUID?.() || `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    if (!txIdemKey) setTxIdemKey(idem);

await postChangeStatus({
  product_id:      txRow.product_id,
  variant_id:      txRow.variant_id ?? null,
  location_id:     txRow.location_id,
  from_status:     from,
  to_status:       csToStatus,
  qty_nos:         qty,
  reason_code:     'ADJUST',       // short, DB-safe code (use any short code your backend expects)
  note:            csReason,       // put the free-text here (backend can ignore if unused)
  idempotency_key: idem,
});

    await load();
    setCsOpen(false);
    setTxRow(null);
    setTxIdemKey(null);
  } catch (e) {
    const status = e?.status || e?.response?.status;
    const msg = e?.message || e?.response?.data?.error || 'Status change failed';
    setCsError(msg);
    if (status === 400 && /Insufficient/i.test(msg)) await load();
    if (status === 409) setCsError('That change is still processing. Try again shortly.');
  } finally {
    setCsSubmitting(false);
  }
};

const submitRemoveDamaged = async () => {
  if (!txRow) return;
  const max = bucket(txRow, 'DAMAGED') || 0;
  const qty = Number(rdQty || 0);

  if (!qty || qty <= 0)  { setRdError('Enter a quantity > 0'); return; }
  if (qty > max)         { setRdError(`Max available in DAMAGED: ${max}`); return; }
  if (!String(rdReason || '').trim()) { setRdError('Reason is required'); return; }
  if (!rdFile) { setRdError('Attachment is required (photo or PDF).'); return; }

  setRdSubmitting(true); setRdError('');
  try {
    const idem = txIdemKey || (window.crypto?.randomUUID?.() || `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    if (!txIdemKey) setTxIdemKey(idem);

   // 1) upload file to MinIO, get key
   const up = await uploadInventoryMedia(rdFile, { scope: 'remove-damaged', refId: txRow.product_id });
   if (!up?.key) throw new Error('Upload failed: no key returned');


       // 2) call remove-damaged with the object key (server will store canonical URL)
   await postRemoveDamaged({
      product_id:  txRow.product_id,
      variant_id:  txRow.variant_id ?? null,
      location_id: txRow.location_id,
      qty_nos:     qty,
      reason:      String(rdReason || '').trim(),
      attachment_key: up.key,   
      idempotency_key: idem,
    });

    await load();          // refresh table to reflect removal
    setRdOpen(false);      // close modal
    setChooseOpen(false);  // ensure choice is closed too
    setTxRow(null);
    setTxIdemKey(null);
    try { if (rdPreview) URL.revokeObjectURL(rdPreview); } catch {}
   setRdFile(null); setRdPreview('');
  } catch (e) {
    const status = e?.status || e?.response?.status;
    const msg = e?.response?.data?.error || e?.message || 'Remove damaged failed';
    setRdError(msg);
    if (status === 400 && /Insufficient/i.test(msg)) await load();
    if (status === 409) setRdError('That request is still processing. Try again shortly.');
  } finally {
    setRdSubmitting(false);
  }
};


// submit transfer
const submitTransfer = async () => {
  if (!txRow || !shelfSel) return; // ensure objects exist before accessing ids

  // block same-shelf transfers (no-op)
  if (String(shelfSel.id) === String(txRow.shelf_id ?? txRow.location_id)) {
    setTxError('Pick a different shelf (from and to cannot be the same).');
    return;
  }

  setTxError('');
  const max = bucketsForRow(txRow)[txBucket] || 0;
  const qty = Number(txQty || 0);
  if (!qty || qty <= 0)  { setTxError('Enter a quantity > 0'); return; }
  if (qty > max)         { setTxError(`Max available in ${txBucket}: ${max}`); return; }

  setTxSubmitting(true);
  try {
    // reuse the same idempotency key for all retries while modal is open
    const idem = txIdemKey || (
      (window.crypto && window.crypto.randomUUID)
        ? window.crypto.randomUUID()
        : `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`
    );
    if (!txIdemKey) setTxIdemKey(idem);

    await postMgmtTransfer({
      product_id: txRow.product_id,
      variant_id: txRow.variant_id ?? null,
      from_location_id: txRow.location_id,
      to_location_id:   shelfSel.id,
      status: txBucket,
      qty_nos: qty,
      idempotency_key: idem,
    });

    await load();        // refresh table with latest balances
    closeTransfer();     // also clears idem key
} catch (e) {
  const status = e?.status || e?.response?.status;
  const msg = e?.response?.data?.error || e?.message || 'Transfer failed';
  setTxError(msg);
  if (status === 400 && /Insufficient/i.test(msg)) { await load(); }
  if (status === 409) { setTxError('That transfer is still processing. Please try again in a moment.'); }
} finally {
    setTxSubmitting(false);
  }
};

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

  useEffect(() => {
  let alive = true;
  (async () => {
    if (!baseRows.length) { if (alive) setDeadMap(new Map()); return; }

    // Build unique (product_id, variant_id) list
    const seen = new Set();
    const items = [];
    for (const r of baseRows) {
      const k = keyPV(r.product_id, r.variant_id ?? null);
      if (seen.has(k)) continue;
      seen.add(k);
      items.push({ product_id: r.product_id, variant_id: r.variant_id ?? null });
    }

    try {
      const resp = await evalRules(items);
      const arr = resp?.rows || resp?.data?.rows || [];
      const m = new Map();
      for (const x of arr) {
        const d = {
          is_dead: !!x?.dead?.is_dead,
          age_days: x?.dead?.days_since_anchor ?? null,
          rule_days: x?.rule?.dead_stock_days ?? null,
          anchor_at: x?.dead?.anchor_at || null,
        };
        m.set(keyPV(x.product_id, x.variant_id ?? null), {
          ...d,
          over_days: (d.age_days ?? 0) - (d.rule_days ?? 0),
        });
      }
      if (alive) setDeadMap(m);
    } catch {
      if (alive) setDeadMap(new Map());
    }
  })();
  return () => { alive = false; };
}, [baseRows]);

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


// 👇 ADD THESE 4 LINES
floor_id:  r.floor_id  ?? loc.floor_id,
zone_id:   r.zone_id   ?? loc.zone_id,
rack_id:   r.rack_id   ?? loc.rack_id,
shelf_id:  r.shelf_id  ?? loc.shelf_id,

           // 👇 NEW: attach per-(product,variant) dead status for the UI
          dead_flag: deadMap.get(keyPV(r.product_id, r.variant_id ?? null)) || null,



          };
        })
      );
      if (alive) setRows(joined);
    })();
    return () => { alive = false; };
  }, [baseRows, deadMap]);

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
         <style>{CHIP_HOVER_CSS}</style>
      {/* Top bar */}
      <div style={S.top}>
        <div style={S.title}>Inventory Management</div>
        <button style={S.btn} onClick={load} title="Reload">
          <RefreshCw size={16}/> Reload
        </button>
        <button style={S.primary} onClick={() => setShowMap(true)} title="Open Map View">
          <MapIcon size={16}/> Map View
        </button>
        <button
          style={S.btn}
          onClick={() => setShowManualAdd(true)}
          title="Manually add stock to a shelf"
        >
          <PlusCircle size={16}/> Manual Add
        </button>
        <button
          style={S.btn}
         onClick={() => setShowRemove(true)}
          title="Remove damaged/dead stock from inventory"
        >
          <Trash2 size={16}/> Remove Stock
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
  {(() => {
    const df = r.dead_flag || {};
    const localQty = (bucket(r, 'NORMAL') || 0) + (bucket(r, 'DAMAGED') || 0);
    const normalStyle =
      localQty > 0
        ? (df.is_dead ? S.chip('#FEE2E2', '#B91C1C') : S.chip('#ECFDF5', '#047857'))
        : S.chip('#F3F4F6', '#6B7280'); // neutral when no stock here

    return (
      <>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <span
            className="chipBtn"
            style={normalStyle}
            role="button"
            onClick={() => handleChipClick(r, 'NORMAL')}
            title={df.is_dead ? 'Normal stock is considered dead' : 'Normal stock is healthy'}
          >
            NORMAL: {bucket(r, 'NORMAL')}
          </span>
          <span
            className="chipBtn"
            style={S.chip('#FEF3C7', '#92400E')}
            role="button"
            onClick={() => handleChipClick(r, 'DAMAGED')}
          >
            DAMAGED: {bucket(r, 'DAMAGED')}
          </span>
        </div>

        {df.is_dead && localQty > 0 && (
          <div style={{ ...S.small, marginTop: 6, color: '#B91C1C' }}>
            Dead for {Math.max(0, (r.dead_flag?.over_days ?? 0))} days
            {' '}(<strong>age</strong> {r.dead_flag?.age_days ?? '—'}d
            {' '}· <strong>rule</strong> {r.dead_flag?.rule_days ?? '—'}d
            {r.dead_flag?.anchor_at ? ` · anchor ${fmtISODate(r.dead_flag.anchor_at)}` : ''})
          </div>
        )}
      </>
    );
  })()}
</td>

                    {/* Action */}
                    <td style={{ ...S.td, textAlign:'right' }}>
                      <button
                        style={S.actionBtn}
                        title="Transfer this stock"
                        onClick={() => openTransfer(r)}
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
      
      <ChangeStatusMini
  open={csOpen}
  onClose={() => { setCsOpen(false); setTxRow(null); }}
  row={txRow}
  fromStatus={txRow?.fromStatus}
  toStatus={csToStatus}
  setToStatus={setCsToStatus}
  qty={csQty}
  setQty={setCsQty}
  maxAvail={txRow ? bucket(txRow, txRow.fromStatus) : 0}
  reason={csReason}
  setReason={setCsReason}
  submitting={csSubmitting}
  error={csError}
  onSubmit={submitChangeStatus}
/>

{/* Choose action for DAMAGED */}
<ChooseActionMini
  open={chooseOpen}
  onClose={() => setChooseOpen(false)}
  onChangeStatus={() => { setChooseOpen(false); setCsOpen(true); }}
  onRemoveDamaged={() => { setChooseOpen(false); setRdOpen(true); }}
/>

{/* Remove damaged mini modal */}
<RemoveDamagedMini
  open={rdOpen}
  onClose={() => { setRdOpen(false); }}
  row={txRow}
  qty={rdQty} setQty={setRdQty}
  maxAvail={txRow ? bucket(txRow, 'DAMAGED') : 0}
  reason={rdReason} setReason={setRdReason}
 attachmentFile={rdFile} setAttachmentFile={setRdFile}
  previewUrl={rdPreview} setPreviewUrl={setRdPreview}
  submitting={rdSubmitting}
  error={rdError}
  onSubmit={submitRemoveDamaged}
/>


      {/* Transfer modal */}
     <TransferModal
       open={txOpen}
       onClose={closeTransfer}
       row={txRow}
       onSubmit={submitTransfer}
       buckets={bucketsForRow(txRow || {})}
       rackQ={rackQ} setRackQ={setRackQ}
       rackBusy={rackBusy} rackResults={rackResults}
       onSearchRack={onSearchRack}
       rackSel={rackSel} setRackSel={setRackSel}
       shelfOpts={shelfOpts}
       shelfSel={shelfSel} setShelfSel={setShelfSel}
       txBucket={txBucket} setTxBucket={setTxBucket}
       txQty={txQty} setTxQty={setTxQty}
       submitting={txSubmitting}
       error={txError}
     />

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


      {/* Manual Add overlay */}
{showManualAdd && (
  <div style={{ position:'fixed', inset:0, background:'rgba(17,24,39,0.40)',
                display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000 }}>
    <div style={{ width:'96vw', height:'88vh', background:'#fff', borderRadius:12,
                  overflow:'hidden', border:'1px solid #E6E9EE',
                  boxShadow:'0 12px 40px rgba(2,6,23,0.25)' }}>
      {/* no header bar */}
      <div style={{ height:'100%' }}>
             <InventoryManualAdd
          onClose={() => setShowManualAdd(false)}
          onCommitted={async () => {
            setShowManualAdd(false); // close the overlay
            await load();            // soft refresh the table
          }}
       />
      </div>
    </div>
  </div>
)}

{/* Remove Stock overlay */}
{showRemove && (
  <div style={{ position:'fixed', inset:0, background:'rgba(17,24,39,0.40)',
                display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000 }}>
    <div style={{ width:'96vw', height:'88vh', background:'#fff', borderRadius:12,
                  overflow:'hidden', border:'1px solid #E6E9EE',
                  boxShadow:'0 12px 40px rgba(2,6,23,0.25)' }}>
      <div style={{ display:'flex', alignItems:'center', padding:10, borderBottom:'1px solid #F3F4F6' }}>
        <strong style={{ fontSize:16 }}>Remove Stock</strong>
        <div style={{ flex:1 }} />
        <button style={S.btn} onClick={() => setShowRemove(false)}><X size={16}/> Close</button>
      </div>
      <div style={{ height:'calc(100% - 48px)' }}>
        <InventoryRemoveSock onClose={() => setShowRemove(false)} />
      </div>
    </div>
  </div>
)}


    </div>
  );
}