// services/inventory-services/inventory-frontend/src/pages/InventoryMapView.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight, ChevronLeft, Home, X } from 'lucide-react';
import {
  listLocations as listInvLocations,
  getStock as getMgmtStock,
  getBreadcrumbs,
  getProduct,
} from '../api.js';

/* ===== shared sizing ===== */
const TILE_W = 140;                 // shelf tile width (and rack tile height parity)
const TILE_H = 86;                  // tile height (rack header + shelf squares)
const SHELVES_PER_ROW = 4;          // shelves per row inside a rack card
const RACKS_PER_ROW = 4;            // racks per row inside a zone
const GAP_PX = 8;                   // gap used inside rack card
const RACK_CARD_W = (SHELVES_PER_ROW * TILE_W) + ((SHELVES_PER_ROW - 1) * GAP_PX);

/* ===== pagination ===== */
const PAGE_SIZE = 50;

/* ---------------- styles ---------------- */
const S = {
  wrap:{ display:'grid', gridTemplateColumns:'360px 1fr', height:'100%' },
  left:{ borderRight:'1px solid #F3F4F6', padding:12, overflow:'auto' },
  right:{ padding:12, overflow:'auto' },

  small:{ fontSize:12, color:'#6B7280' },
  section:{ fontWeight:800, margin:'10px 0 6px' },
  pill:(active)=>({
    padding:'6px 10px', border:'1px solid #E6E9EE', borderRadius:999,
    cursor:'pointer', background: active ? '#EEF2FF' : '#fff', fontWeight:700, fontSize:12
  }),
  rack:{ border:'1px solid #E6E9EE', borderRadius:10, padding:10, display:'grid', gridTemplateColumns:'1fr auto', alignItems:'center', marginBottom:8 },
  shelf:{ padding:'8px', border:'1px dashed #E6E9EE', borderRadius:8, cursor:'pointer' },

  /* canvas (right) */
  canvasWrap:{
    display:'flex',
    flexWrap:'wrap',   // zones can sit beside each other
    gap:14,
    alignItems:'flex-start',
    width:'100%'
  },
  zoneBoard:{
    border:'1px solid #E6E9EE',
    borderRadius:14,
    background:'#fff',
    boxShadow:'0 6px 22px rgba(2,6,23,.06)',
    overflow:'hidden',
    display:'inline-block',
    width:'fit-content',
    maxWidth:'100%'
  },
  zoneHead:{
    background:'#111827',
    color:'#fff',
    padding:'18px 20px',
    minHeight:64,
    display:'flex',
    alignItems:'center',
    gap:10,
    fontWeight:900,
    fontSize:16,
    letterSpacing:0.4,
    textTransform:'uppercase'
  },
  rackGrid:{
    padding:12,
    display:'grid',
    gap:12,
    alignItems:'start',
    justifyContent:'start'
  },
  rackBox:{ display:'flex', flexDirection:'column', gap:8 },
  rackTile:{
    background:'#16a34a',
    color:'#fff',
    borderRadius:12,
    padding:'10px 12px',
    boxShadow:'0 4px 14px rgba(22,163,74,0.25)',
    height:TILE_H,
    display:'flex',
    alignItems:'center',
    width:'100%'
  },
  rackTitle:{
    display:'flex',
    alignItems:'center',
    gap:8,
    fontWeight:900,
    whiteSpace:'nowrap',
    overflow:'hidden',
    textOverflow:'ellipsis'
  },
  shelfRowBelow:{
    display:'grid',
    gap:GAP_PX,
    justifyContent:'start',
    width:'100%'
  },
  shelfTile:{
    display:'grid',
    placeItems:'center',
    height:TILE_H,
    width:TILE_W,
    borderRadius:12,
    background:'#FDE68A',
    border:'1px solid #FCD34D',
    color:'#78350F',
    fontWeight:800,
    cursor:'pointer',
    boxShadow:'0 2px 6px rgba(124,45,18,0.10)',
    whiteSpace:'nowrap',
    overflow:'hidden',
    textOverflow:'ellipsis'
  },

  /* modal */
  modalBackdrop:{
    position:'fixed', inset:0, background:'rgba(0,0,0,0.35)',
    display:'grid', placeItems:'center', zIndex:50
  },
  modalCard:{
    width:'min(1100px, 92vw)',
    maxHeight:'85vh',
    background:'#fff',
    borderRadius:16,
    boxShadow:'0 20px 50px rgba(0,0,0,0.25)',
    display:'grid',
    gridTemplateRows:'auto 1fr auto',
    overflow:'hidden'
  },
  modalHeader:{
    padding:'14px 18px',
    borderBottom:'1px solid #E5E7EB',
    display:'flex',
    alignItems:'center',
    justifyContent:'space-between',
    gap:12
  },
  crumb:{
    fontSize:14, color:'#374151'
  },
  modalBody:{ padding:16, overflow:'auto' },
  modalFooter:{
    padding:12,
    borderTop:'1px solid #E5E7EB',
    display:'flex',
    justifyContent:'flex-end',
    gap:10
  },
  btn:{
    padding:'8px 12px',
    border:'1px solid #D1D5DB',
    borderRadius:10,
    background:'#fff',
    cursor:'pointer',
    fontWeight:700
  },
  btnPrimary:{
    padding:'8px 12px',
    border:'1px solid #2563EB',
    borderRadius:10,
    background:'#2563EB',
    color:'#fff',
    cursor:'pointer',
    fontWeight:700
  }
};

/* -------------- utils -------------- */
const pickArr = (r) => Array.isArray(r?.data) ? r.data : (Array.isArray(r) ? r : []);

// ---- product join for names/colour (cached) ----
const productCache = new Map(); // key: `${pid}|${vid||''}` -> { product_name, color_name }

async function ensureProductNameAndColor(pid, vid = null) {
  const key = `${pid}|${vid ?? ''}`;
  if (productCache.has(key)) return productCache.get(key);

  try {
    const res = await getProduct(pid, { params: { include: 'variants' } });
    const p = res?.data ?? res ?? {};
    const variants = Array.isArray(p.variants) ? p.variants : [];
    const v = vid != null ? variants.find(x => Number(x?.id) === Number(vid)) : null;

    const out = {
      product_name: p.name || p.product_name || `#${pid}`,
      color_name: v?.colour || v?.color || v?.description || p.color_name || '',
    };
    productCache.set(key, out);
    return out;
  } catch {
    const out = { product_name: `#${pid}`, color_name: '' };
    productCache.set(key, out);
    return out;
  }
}

async function enrichShelfRows(rows) {
  return Promise.all(
    (rows || []).map(async (r) => {
      const info = await ensureProductNameAndColor(r.product_id, r.variant_id);
      return {
        ...r,
        product_name: r.product_name || info.product_name,
        color_name:   r.color_name   || info.color_name,
      };
    })
  );
}

/* -------------- canvas renderer -------------- */
function FloorCanvas({ graph, onShelfClick, loading }) {
  if (loading) return <div style={{ color:'#6B7280' }}>Loading map…</div>;
  if (!graph) return <div style={{ color:'#6B7280' }}>Select a floor to view its map.</div>;
  if (!graph.zones?.length) return <div style={{ color:'#6B7280' }}>This floor has no zones.</div>;

  return (
    <div style={S.canvasWrap}>
      {graph.zones.map((zone) => {
        const rackCount = (zone.racks || []).length;
        const rackCols  = Math.max(1, Math.min(RACKS_PER_ROW, rackCount)); // 1..4
        return (
          <div key={zone.id} style={S.zoneBoard}>
            <div style={S.zoneHead}>
              <Home size={18} />
              <div>{zone.name || zone.full_code || `Zone #${zone.id}`}</div>
            </div>

            <div
              style={{
                ...S.rackGrid,
                gridTemplateColumns: `repeat(${rackCols}, ${RACK_CARD_W}px)`
              }}
            >
              {(zone.racks || []).map((rk) => (
                <div key={rk.id} style={{ ...S.rackBox, width: RACK_CARD_W }}>
                  {/* Rack header */}
                  <div style={S.rackTile} title={rk.full_code || rk.name}>
                    <div style={S.rackTitle}>
                      <Home size={16} />
                      <span>{rk.name || rk.full_code || `Rack #${rk.id}`}</span>
                    </div>
                  </div>

                  {/* Shelves */}
                  <div
                    style={{
                      ...S.shelfRowBelow,
                      gridTemplateColumns: `repeat(${SHELVES_PER_ROW}, ${TILE_W}px)`
                    }}
                  >
                    {(rk.shelves || []).map((sh) => (
                      <button
                        key={sh.id}
                        type="button"
                        style={S.shelfTile}
                        title={sh.full_code || sh.name}
                        onClick={() => onShelfClick(sh)}
                      >
                        {sh.name || sh.full_code || `Shelf #${sh.id}`}
                      </button>
                    ))}
                    {(!rk.shelves || rk.shelves.length === 0) && (
                      <span
                        style={{
                          ...S.small,
                          color:'#052e16',
                          height:TILE_H,
                          display:'grid',
                          placeItems:'center',
                          gridColumn:`span ${SHELVES_PER_ROW}`
                        }}
                      >
                        No shelves
                      </span>
                    )}
                  </div>
                </div>
              ))}
              {(zone.racks || []).length === 0 && (
                <div style={{ ...S.small, padding:'8px 10px' }}>No racks in this zone.</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* -------------- modal -------------- */
function ShelfModal({
  open, onClose, path, shelf, rows, loading, onLoadMore, hasMore, loadMoreBusy
}) {
  if (!open) return null;

  return (
    <div style={S.modalBackdrop} onMouseDown={onClose}>
      <div
        style={S.modalCard}
        onMouseDown={(e)=> e.stopPropagation()} // keep clicks inside from closing
      >
        <div style={S.modalHeader}>
          <div>
            <div style={{ fontWeight:900 }}>Shelf: {path?.shelf || shelf?.full_code || `#${shelf?.id}`}</div>
            <div style={S.crumb}>
              {path?.floor || '—'} &nbsp;›&nbsp; {path?.zone || '—'} &nbsp;›&nbsp; {path?.rack || '—'} &nbsp;›&nbsp; {path?.shelf || '—'}
            </div>
          </div>
          <button onClick={onClose} style={S.btn} title="Close">
            <X size={16}/>
          </button>
        </div>

        <div style={S.modalBody}>
          {!rows ? (
            <div style={{ color:'#6B7280' }}>Loading shelf stock…</div>
          ) : rows.length === 0 ? (
            <div style={{ color:'#6B7280' }}>No stock on this shelf.</div>
          ) : (
            <table style={{ width:'100%', borderCollapse:'separate', borderSpacing:0, minWidth: 720 }}>
             <thead style={{ background:'#F9FAFB' }}>
  <tr>
     <th style={{ textAlign:'center', padding:'10px 12px',
              borderBottom:'1px solid #E6E9EE', borderRight:'1px solid #E6E9EE', width:70 }}>S.No</th>
 <th style={{ textAlign:'center', padding:'10px 12px',
              borderBottom:'1px solid #E6E9EE', borderRight:'1px solid #E6E9EE' }}>Product</th>
 <th style={{ textAlign:'center', padding:'10px 12px',
              borderBottom:'1px solid #E6E9EE', borderRight:'1px solid #E6E9EE', width:160 }}>Colour</th>
 <th style={{ textAlign:'center', padding:'10px 12px',
              borderBottom:'1px solid #E6E9EE', borderRight:'1px solid #E6E9EE' }}>On-hand</th>
 <th style={{ textAlign:'center', padding:'10px 12px',
              borderBottom:'1px solid #E6E9EE', borderRight:'1px solid #E6E9EE' }}>Off-hand</th>
 <th style={{ textAlign:'center', padding:'10px 12px',
              borderBottom:'1px solid #E6E9EE', borderRight:'1px solid #E6E9EE' }}>Buckets</th>
 <th style={{ textAlign:'center', padding:'10px 12px',
              borderBottom:'1px solid #E6E9EE', borderRight:'1px solid #E6E9EE', width:140 }}>Action</th>
  </tr>
</thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={`${r.product_id}-${r.variant_id}-${i}`}>
                       {/* S.No */}
                        <td style={{ padding:'10px 12px', borderBottom:'1px solid #F3F4F6' }}>{i + 1}</td>

                    <td style={{ padding:'10px 12px', borderBottom:'1px solid #F3F4F6' }}>
                      <div style={{ fontWeight:700 }}>{r.product_name || `#${r.product_id}`}</div>
                      <div style={S.small}>Variant: <strong>{r.variant_name || (r.variant_id ? `#${r.variant_id}` : '—')}</strong></div>
                    </td>
                   <td style={{ padding:'10px 12px', borderBottom:'1px solid #F3F4F6' }}>
     {r.color_name || r.color || r.colour || r.variant_color || r.variant_colour || r.variant_name || '—'}
   </td>
                    <td style={{ padding:'10px 12px', borderBottom:'1px solid #F3F4F6', textAlign:'right' }}>
                      {Number(r.on_hand_nos ?? 0).toFixed(3)}
                    </td>
                    <td style={{ padding:'10px 12px', borderBottom:'1px solid #F3F4F6', textAlign:'right' }}>
                      {Number(r.offhand_nos ?? 0).toFixed(3)}
                    </td>
                    <td style={{ padding:'10px 12px', borderBottom:'1px solid #F3F4F6' }}>
                      <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
                        <span style={{ padding:'2px 8px', borderRadius:999, fontSize:12, fontWeight:700, background:'#ECFDF5', color:'#047857' }}>
                          NORMAL: {Number(r.buckets?.NORMAL ?? 0)}
                        </span>
                        <span style={{ padding:'2px 8px', borderRadius:999, fontSize:12, fontWeight:700, background:'#FEF3C7', color:'#92400E' }}>
                          DAMAGED: {Number(r.buckets?.DAMAGED ?? 0)}
                        </span>
                        <span style={{ padding:'2px 8px', borderRadius:999, fontSize:12, fontWeight:700, background:'#FEE2E2', color:'#991B1B' }}>
                          REJECTED: {Number(r.buckets?.REJECTED ?? 0)}
                        </span>
                        <span style={{ padding:'2px 8px', borderRadius:999, fontSize:12, fontWeight:700, background:'#E5E7EB', color:'#374151' }}>
                          DEAD: {Number(r.buckets?.DEAD ?? 0)}
                        </span>
                      </div>

                    </td>


                      {/* Action */}
   <td style={{ padding:'10px 12px', borderBottom:'1px solid #F3F4F6', textAlign:'right' }}>
     <button
       style={S.btnPrimary}
       onClick={() => alert(`Transfer: ${r.product_name || r.product_id} (${path?.shelf || ''})`)}
       title="Transfer"
     >
       Transfer
     </button>
   </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div style={S.modalFooter}>
          {hasMore && (
            <button
              onClick={onLoadMore}
              style={S.btnPrimary}
              disabled={loadMoreBusy || loading}
              title="Load more"
            >
              {loadMoreBusy ? 'Loading…' : 'Load more'}
            </button>
          )}
          <button onClick={onClose} style={S.btn}>Close</button>
        </div>
      </div>
    </div>
  );
}

/* -------------- page -------------- */
export default function InventoryMapView({ onClose }) {
  const [loading, setLoading] = useState(false);
  const [floors, setFloors] = useState([]);
  const [zones, setZones] = useState([]);
  const [racks, setRacks] = useState([]);
  const [shelves, setShelves] = useState([]);

  const [floorId, setFloorId] = useState(null);
  const [zoneId, setZoneId] = useState(null);
  const [rackId, setRackId] = useState(null);

  // selection & path
  const [selectedShelf, setSelectedShelf] = useState(null);
  const [path, setPath] = useState({ floor:'', zone:'', rack:'', shelf:'' });

  // shelf data + pagination
  const [shelfStock, setShelfStock] = useState(null);
  const [shelfOffset, setShelfOffset] = useState(0);
  const [shelfHasMore, setShelfHasMore] = useState(false);
  const [shelfMoreBusy, setShelfMoreBusy] = useState(false);

  // modal
  const [modalOpen, setModalOpen] = useState(false);

  const [err, setErr] = useState('');
  const [graphLoading, setGraphLoading] = useState(false);
  const [floorGraph, setFloorGraph] = useState(null);

  /* ----- load floors ----- */
  useEffect(() => {
    (async () => {
      setLoading(true); setErr('');
      try {
        const res = await listInvLocations({ type: 'FLOOR', active: 'true' });
        const fl  = pickArr(res);
        setFloors(fl);
        if (fl.length) setFloorId(fl[0].id);
      } catch (e) { setErr(e?.message || 'Failed to load map.'); }
      finally { setLoading(false); }
    })();
  }, []);

  /* ----- helper: build floor graph for canvas ----- */
  async function loadFloorGraph(fid) {
    if (!fid) { setFloorGraph(null); return; }
    setGraphLoading(true);
    try {
      const zList = pickArr(await listInvLocations({ parent_id: fid, type: 'ZONE',  active: 'true', limit: 1000 }));
      const zonesWithChildren = await Promise.all(zList.map(async (z) => {
        const rList = pickArr(await listInvLocations({ parent_id: z.id, type: 'RACK',  active: 'true', limit: 1000 }));
        const racksWithShelves = await Promise.all(rList.map(async (rk) => {
          const sList = pickArr(await listInvLocations({ parent_id: rk.id, type: 'SHELF', active: 'true', limit: 2000 }));
          return { ...rk, shelves: sList };
        }));
        return { ...z, racks: racksWithShelves };
      }));
      setFloorGraph({ id: fid, zones: zonesWithChildren });
    } catch (e) {
      setErr(e?.message || 'Failed to load map for this floor.');
      setFloorGraph(null);
    } finally { setGraphLoading(false); }
  }

  /* ----- floor → zones (left lists) + build canvas ----- */
  useEffect(() => {
    if (!floorId) {
      setZones([]); setRacks([]); setShelves([]);
      setZoneId(null); setRackId(null); setSelectedShelf(null);
      setShelfStock(null); setPath({ floor:'', zone:'', rack:'', shelf:'' });
      setFloorGraph(null);
      return;
    }
    (async () => {
      setLoading(true); setErr('');
      try {
        const res  = await listInvLocations({ parent_id: floorId, type: 'ZONE', active: 'true' });
        const list = pickArr(res);
        setZones(list);
        setRacks([]); setShelves([]); setZoneId(null); setRackId(null);
        setSelectedShelf(null); setShelfStock(null);
        setPath(p => ({ ...p, floor: (floors.find(f=>f.id===floorId)?.name || '') }));
        loadFloorGraph(floorId);
      } catch (e) { setErr(e?.message || 'Failed to load zones for this floor.'); }
      finally { setLoading(false); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floorId]);

  /* ----- zone → racks (left lists only) ----- */
  useEffect(() => {
    if (!zoneId) {
      setRacks([]); setShelves([]); setRackId(null); setSelectedShelf(null);
      setShelfStock(null); setPath(p => ({ ...p, zone:'', rack:'', shelf:'' }));
      return;
    }
    (async () => {
      setLoading(true); setErr('');
      try {
        const res  = await listInvLocations({ parent_id: zoneId, type: 'RACK', active: 'true' });
        const list = pickArr(res);
        setRacks(list);
        setShelves([]); setRackId(null); setSelectedShelf(null); setShelfStock(null);
        setPath(p => ({ ...p, zone: (zones.find(z=>z.id===zoneId)?.name || '') }));
      } catch (e) { setErr(e?.message || 'Failed to load racks.'); }
      finally { setLoading(false); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoneId, floorId]);

  /* ----- rack → shelves (left lists only) ----- */
  useEffect(() => {
    if (!rackId) {
      setShelves([]); setSelectedShelf(null); setShelfStock(null);
      setPath(p => ({ ...p, rack:'', shelf:'' }));
      return;
    }
    (async () => {
      setLoading(true); setErr('');
      try {
        const res  = await listInvLocations({ parent_id: rackId, type: 'SHELF', active: 'true' });
        const list = pickArr(res);
        setShelves(list);
        setSelectedShelf(null); setShelfStock(null);
        setPath(p => ({ ...p, rack: (racks.find(r=>r.id===rackId)?.name || '') }));
      } catch (e) { setErr(e?.message || 'Failed to load shelves.'); }
      finally { setLoading(false); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rackId, zoneId, floorId]);

  /* ----- open shelf → modal + first page (limit 50) + breadcrumbs ----- */
  const openShelf = async (shelf) => {
    setSelectedShelf(shelf);
    setShelfStock(null);
    setShelfOffset(0);
    setShelfHasMore(false);
    setModalOpen(true);
    setErr('');

    try {
      const resp = await getMgmtStock({ location_id: shelf.id, limit: PAGE_SIZE, offset: 0 });
  const arr = Array.isArray(resp) ? resp : (resp?.rows || resp?.data?.rows || resp?.data || []);
  const safe = Array.isArray(arr) ? arr : [];
  const enriched = await enrichShelfRows(safe);   // <-- join names/colour
  setShelfStock(enriched);
  setShelfOffset(enriched.length);
  setShelfHasMore(enriched.length === PAGE_SIZE);
    } catch (e) {
      setErr(e?.message || 'Failed to fetch shelf stock.');
      setShelfStock([]);
    }

    try {
      const bcRes = await getBreadcrumbs(shelf.id);
      const bc = (bcRes?.data ?? bcRes ?? []);
      const find = (t) => bc.find(x => String(x.type).toUpperCase() === t);
      setPath({
        floor: find('FLOOR')?.name || path.floor || '',
        zone:  find('ZONE')?.name  || path.zone  || '',
        rack:  find('RACK')?.name  || path.rack  || '',
        shelf: find('SHELF')?.name || shelf.name || '',
      });
    } catch {
      setPath(p => ({ ...p, shelf: shelf.name || '' }));
    }
  };

  const loadMoreShelf = async () => {
    if (!selectedShelf) return;
    setShelfMoreBusy(true);
    try {
  const resp = await getMgmtStock({ location_id: selectedShelf.id, limit: PAGE_SIZE, offset: shelfOffset });
  const arr = Array.isArray(resp) ? resp : (resp?.rows || resp?.data?.rows || resp?.data || []);
  const safe = Array.isArray(arr) ? arr : [];
  const enriched = await enrichShelfRows(safe);   // <-- join names/colour
  setShelfStock(prev => (prev || []).concat(enriched));
  setShelfOffset(prev => prev + enriched.length);
  setShelfHasMore(enriched.length === PAGE_SIZE);
    } catch (e) {
      setErr(e?.message || 'Failed to load more.');
    } finally {
      setShelfMoreBusy(false);
    }
  };

  const closeModal = () => {
    setModalOpen(false);
  };

  /* ----- zone chips (left) ----- */
  const ZoneChips = useMemo(() => (
    <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
      {zones.map(z => (
        <div
          key={z.id}
          style={S.pill(z.id === zoneId)}
          onClick={() => setZoneId(z.id === zoneId ? null : z.id)}
          title={z.full_code || z.name}
        >
          {z.name || z.full_code || `Zone #${z.id}`}
        </div>
      ))}
      {!zones.length && <div style={S.small}>No zones.</div>}
    </div>
  ), [zones, zoneId]);

  /* ----- render ----- */
  return (
    <div style={S.wrap}>
      {/* Left: selectors */}
      <div style={S.left}>
        <div style={S.section}>Floor</div>
        <select
          value={floorId || ''}
          onChange={(e)=> setFloorId(e.target.value ? Number(e.target.value) : null)}
          style={{ width:'100%', height:36, border:'1px solid #E6E9EE', borderRadius:8, padding:'0 8px' }}
        >
          <option value="">Select floor…</option>
          {floors.map(f => (
            <option key={f.id} value={f.id}>{f.name || f.full_code || `Floor #${f.id}`}</option>
          ))}
        </select>

        <div style={S.section}>Zones</div>
        {ZoneChips}

        <div style={S.section}>Racks</div>
        <div>
          {racks.map(r => (
            <div key={r.id} style={S.rack}>
              <div>
                <div style={{ fontWeight: 700 }}>{r.name || r.full_code || `Rack #${r.id}`}</div>
                <div style={S.small}>Code: {r.full_code || '—'}</div>
              </div>
              <button
                onClick={() => setRackId(r.id === rackId ? null : r.id)}
                style={{ padding:'6px 10px', border:'1px solid #E6E9EE', borderRadius:8, background:'#fff', cursor:'pointer' }}
                title="Show shelves"
              >
                {r.id === rackId ? <ChevronLeft size={16}/> : <ChevronRight size={16}/>}
              </button>
            </div>
          ))}
          {!racks.length && <div style={S.small}>No racks.</div>}
        </div>

        <div style={S.section}>Shelves</div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(2, minmax(0,1fr))', gap:8 }}>
          {shelves.map(s => (
            <div key={s.id} style={S.shelf} onClick={() => openShelf(s)} title="View shelf stock">
              <div style={{ fontWeight:700 }}>{s.name || s.full_code || `Shelf #${s.id}`}</div>
              <div style={S.small}>Code: {s.full_code || '—'}</div>
            </div>
          ))}
          {!shelves.length && <div style={S.small}>No shelves.</div>}
        </div>

        {err && <div style={{ color:'#B91C1C', marginTop:10 }}>{err}</div>}
        {loading && <div style={{ color:'#6B7280', marginTop:10 }}>Loading…</div>}
      </div>

      {/* Right: map canvas */}
      <div style={S.right}>
        <FloorCanvas graph={floorGraph} loading={graphLoading} onShelfClick={openShelf} />
      </div>

      {/* Shelf modal */}
      <ShelfModal
        open={modalOpen}
        onClose={closeModal}
        path={path}
        shelf={selectedShelf}
        rows={shelfStock}
        loading={!shelfStock}
        onLoadMore={loadMoreShelf}
        hasMore={shelfHasMore}
        loadMoreBusy={shelfMoreBusy}
      />
    </div>
  );
}