// src/pages/Locations.jsx
import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  listLocations,
  getBreadcrumbs,
  createLocation,
  updateLocation,
  archiveLocation,
  restoreLocation,
} from '../api.js';
import {
  Building2,        // FLOOR
  Grid2x2,          // ZONE
  Server,           // RACK
  Archive,          // SHELF
  Pencil,
  Trash2,
  RotateCcw,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Search,
  RefreshCw,
  Plus,
} from 'lucide-react';

/* ─────────────────────────────────────────────
   Local CSS — aligned with Users / GRN styling
   (scoped via unique classnames)
   ───────────────────────────────────────────── */
const styles = `
:root{
  --loc-brand: #111827;
  --loc-black: #111827;
  --loc-border: #e5e7eb;
  --loc-muted: #6b7280;
  --loc-pill: #eef2f7;
  --loc-shadow: 0 16px 40px rgba(0,0,0,.12);
}

/* Page shell (works with your global .p-wrap) */
.loc-wrap{ color: var(--loc-black); }

/* Title (match Users: not super bold) */
.loc-title{
  font-size: 32px; font-weight: 600; letter-spacing:.2px;
  margin: 6px 0 16px;
}


.loc-toolbar{
   /* center the chips while keeping the right-side tools on the right */
   display:grid; grid-template-columns: 1fr auto; align-items:center;
   gap:12px; margin-bottom:12px;
 }
.loc-left{
  display:flex; align-items:center; gap:14px; flex-wrap:wrap;
  justify-self:start;   
}

.loc-right{ display:flex; align-items:center; gap:8px; }

.loc-pill{
   display:flex; align-items:center; gap:12px;
   padding:12px 20px; background:var(--loc-pill); color:#0f172a;
   border-radius:12px; font-weight:800; font-size:16px;
   box-shadow: inset 0 -2px 0 rgba(0,0,0,.03);
   border: 1px solid #e7edf6;
 }
.loc-pill .count{
   padding:2px 8px; font-size:12px; background:#fff; color:#111827; border-radius:9999px;
   border:1px solid #dbe3ee;
 }

/* Buttons (align with Users/GRN) */
.btn{
  display:inline-flex; align-items:center; gap:8px; cursor:pointer;
  padding: 10px 14px; border:1px solid var(--loc-border); border-radius:10px;
  font-size:14px; font-weight:700; background:#fff; color:var(--loc-black);
  transition: all .15s ease;
}
.btn svg{ width:18px; height:18px; }
.btn.sm{ padding: 8px 12px; border-radius:10px; font-size:14px; }
.btn.ghost{ background:#fff; border:1px solid var(--loc-border); color:var(--loc-black); }

/* Filter select styled like inputs */
.loc-select{
  height: 40px; padding:0 12px; border:1px solid var(--loc-border); border-radius:10px; background:#fff;
  font-weight:700;
}

/* Search */
.loc-search{ position:relative; min-width: 280px; }
.loc-search>input{
  width:100%; height:40px; padding:0 38px 0 12px; border:1px solid var(--loc-border); border-radius:10px; background:#fff;
  font-weight:600;
}
.loc-search .icon{ position:absolute; right:10px; top:50%; transform:translateY(-50%); opacity:.9; }

/* Bigger columns and a taller card footprint */
.loc-grid{ display:grid; gap:38px; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); }
.loc-card{
  position:relative; display:flex; flex-direction:column; align-items:center; justify-content:center;
  background:#fff; border:1px solid var(--loc-border); border-radius:22px; padding:24px;
  box-shadow:0 0 0 rgba(0,0,0,0); transition:box-shadow .15s ease, transform .15s ease;
  aspect-ratio: 5 / 4; /* a bit taller than a square */
}
.loc-card:hover{ box-shadow: var(--loc-shadow); transform: translateY(-2px); }

/* ADD tile — dotted border box */
.loc-card-add{
  border:2px dotted var(--loc-border);
  background:#fcfcfd;
  color:#6b7280;
}
.loc-card-add:hover{
  background:#f9fafb;
}
.loc-add-plus{
  width:64px; height:64px; border-radius:16px;
  border:2px dotted #d1d5db; display:flex; align-items:center; justify-content:center;
  margin-bottom:12px;
}
.loc-add-label{ font-weight:800; }

/* Larger icon box */
.loc-iconbox{
  width:96px; height:96px; border-radius:18px; border:1px solid #E6E9EE;
  display:flex; align-items:center; justify-content:center; background:#fff;
}

/* Slightly larger name text */
.loc-name{
  margin-top:16px; font-weight:800; letter-spacing:.2px; text-align:center;
  max-width:92%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
  font-size: 16px;
}
.loc-meta{ margin-top:8px; font-size:13px; color:var(--loc-muted); text-align:center; }

/* top-right action icons */
.loc-actions{
  position:absolute; right:10px; top:10px; display:flex; gap:6px;
}
.loc-ico-btn{
  width:36px; height:36px; display:inline-grid; place-items:center;
  border:1px solid var(--loc-border); border-radius:10px; background:#fff; cursor:pointer;
}
.loc-ico-btn:hover{ background:#f9fafb; }
.loc-ico-danger{ border-color:#fecaca; color:#dc2626; }
.loc-ico-danger:hover{ background:#fee2e2; }

/* status pill (Active/Archived) */
.loc-status{
  display:inline-flex; align-items:center; gap:6px; margin-top:8px;
  font-size:12px; font-weight:700;
}
.loc-active{ color:#065F46; }
.loc-arch{ color:#991B1B; }

/* Empty + loading */
.loc-empty, .loc-loading{
  border:1px solid var(--loc-border); border-radius:12px; background:#fff;
  padding:18px; text-align:center; color:var(--loc-muted);
}

/* skeleton block */
.skel{ height:14px; width:140px; background:#F3F4F6; border-radius:4px; }


/* Section strip (like IT Department — full-width soft band) */
.loc-section-bar{
  display:flex; align-items:center; gap:10px;
  background:#f3f6fb;
  border:1px solid var(--loc-border);
  border-radius:12px;
  padding:10px 14px;
  margin: 12px 0 18px;
}
.loc-section-bar .title{
  font-weight:700; color:#0f172a;
}
.loc-section-bar .num{
  padding:2px 8px; font-size:12px; line-height:1;
  background:#fff; color:#111827; border-radius:9999px;
  border:1px solid #dbe3ee;
}

 .loc-crumbs{
  display:flex; align-items:center; gap:12px;
  margin: 12px 0 16px;
  color:#111827;
 }
.loc-crumbs .crumb{
  display:inline-flex; align-items:center; gap:6px;
  padding:0; background:transparent; border:none; cursor:pointer;
  font-weight:600; color:#0f172a;
}
.loc-crumbs .crumb:hover{ text-decoration:underline; }
.loc-crumbs .sep{ color:#9ca3af; user-select:none; }
.loc-crumbs .crumb.link{ color:#16a34a; }         
.loc-crumbs .crumb.current{
   color:#0f172a; font-weight:800; cursor:default;
 }
 .loc-crumbs .crumb.current:hover{ text-decoration:none; }

`;

/* ─────────────────────────────────────────────
   Icons + colors
   ───────────────────────────────────────────── */
const ICONS = {
  FLOOR: Building2,
  ZONE:  Grid2x2,
  RACK:  Server,
  SHELF: Archive,
};
const COLORS = {
  FLOOR: { bg: '#EEF2FF', fg: '#3730A3', border: '#C7D2FE' }, // indigo
  ZONE:  { bg: '#ECFDF5', fg: '#047857', border: '#A7F3D0' }, // green
  RACK:  { bg: '#DBEAFE', fg: '#1D4ED8', border: '#BFDBFE' }, // blue
  SHELF: { bg: '#FEF3C7', fg: '#92400E', border: '#FDE68A' }, // amber
};
const NEXT = { FLOOR: 'ZONE', ZONE: 'RACK', RACK: 'SHELF' };
const label = (t='') => t.charAt(0) + t.slice(1).toLowerCase();
const pluralLabel = (t='') => {
  const m = { FLOOR: 'Floors', ZONE: 'Zones', RACK: 'Racks', SHELF: 'Shelves' };
  return m[t] || (label(t) + 's');
};
/* ─────────────────────────────────────────────
   Page
   ───────────────────────────────────────────── */
export default function Locations() {
  const [parentId, setParentId] = useState(null);   // null → Floors
  const [type, setType] = useState('FLOOR');
  const [active, setActive] = useState('true');     // 'true' | 'false' | 'all'
  const [rows, setRows] = useState([]);
  const [crumbs, setCrumbs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  // Top stats
  const [stats, setStats] = useState({ floors: 0, zones: 0, racks: 0, shelves: 0 });

  // Per-card child counts (id -> number)
  const [childCounts, setChildCounts] = useState({});

  // client-side search (current list)
  const [q, setQ] = useState('');
  const searchRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true); setErr('');
    try {
      const [listRes, crumbsRes] = await Promise.all([
        listLocations({ parent_id: parentId, type, active }),
        parentId != null ? getBreadcrumbs(parentId) : Promise.resolve({ data: [] }),
      ]);

      const list = Array.isArray(listRes?.data) ? listRes.data : (listRes || []);
      const bc   = Array.isArray(crumbsRes?.data) ? crumbsRes.data : (crumbsRes || []);

      setRows(list);
      setCrumbs(bc);

      // Stats context based on breadcrumb path (like before)
      const idMap = new Map(bc.map(x => [x.type, x.id]));
      const floorId = idMap.get('FLOOR') ?? null;
      const zoneId  = idMap.get('ZONE')  ?? null;
      const rackId  = idMap.get('RACK')  ?? null;

      const [floors, zones, racks, shelves] = await Promise.all([
        listLocations({ parent_id: null,    type: 'FLOOR', active: 'true' }).then(r => r?.data?.length ?? (Array.isArray(r)?r.length:0)),
        floorId != null
          ? listLocations({ parent_id: floorId, type: 'ZONE',  active: 'true' }).then(r => r?.data?.length ?? (Array.isArray(r)?r.length:0))
          : 0,
        zoneId != null
          ? listLocations({ parent_id: zoneId,  type: 'RACK',  active: 'true' }).then(r => r?.data?.length ?? (Array.isArray(r)?r.length:0))
          : 0,
        rackId != null
          ? listLocations({ parent_id: rackId,  type: 'SHELF', active: 'true' }).then(r => r?.data?.length ?? (Array.isArray(r)?r.length:0))
          : 0,
      ]);
      setStats({ floors, zones, racks, shelves });

      // Child counts (for next level)
      if (NEXT[type]) {
        const entries = await Promise.all(
          list.map(async (row) => {
            const res = await listLocations({ parent_id: row.id, type: NEXT[type], active: 'true' });
            const n = res?.data?.length ?? (Array.isArray(res) ? res.length : 0);
            return [row.id, n];
          })
        );
        setChildCounts(Object.fromEntries(entries));
      } else {
        setChildCounts({});
      }
    } catch (e) {
      setErr(e?.message || String(e));
      setRows([]); setCrumbs([]); setStats({ floors:0, zones:0, racks:0, shelves:0 }); setChildCounts({});
    } finally {
      setLoading(false);
    }
  }, [parentId, type, active]);

  useEffect(() => { load(); }, [load]);

  function goInto(node) {
    if (!NEXT[node.type]) return; // SHELF has no children
    setParentId(node.id);
    setType(NEXT[node.type]);
  }
  function goRoot() {
    setParentId(null);
    setType('FLOOR');
  }

  async function onCreate() {
    const name = prompt(`New ${label(type)} name:`);
    if (!name) return;
    try {
      await createLocation({ parent_id: parentId, type, name }); // full_code auto on backend
      load();
    } catch (e) {
      alert(e?.message || 'Create failed');
    }
  }

  async function onRename(row) {
    const name = prompt('New name:', row.name);
    if (!name || name === row.name) return;
    try {
      await updateLocation(row.id, { name });
      load();
    } catch (e) {
      alert(e?.message || 'Update failed');
    }
  }

  async function onArchive(row) {
    if (!confirm('Archive this location?')) return;
    try {
      await archiveLocation(row.id);
      load();
    } catch (e) {
      const msg = String(e?.message || '');
      if (msg.toLowerCase().includes('cannot archive') && msg.toLowerCase().includes('children')) {
        const childType = ( { FLOOR: 'zones', ZONE: 'racks', RACK: 'shelves' }[row.type] ) || 'children';
        alert(`This ${label(row.type).toLowerCase()} has active ${childType} in it — remove/archive them first.`);
      } else {
        alert(msg || 'Archive failed');
      }
    }
  }

  async function onRestore(row) {
    try {
      await restoreLocation(row.id);
      load();
    } catch (e) {
      alert(e?.message || 'Restore failed');
    }
  }

  // Filtered-for-display list (client-side search)
  const displayRows = useMemo(() => {
    if (!q.trim()) return rows;
    const qq = q.trim().toLowerCase();
    return rows.filter(r =>
      String(r.name || '').toLowerCase().includes(qq) ||
      String(r.full_code || '').toLowerCase().includes(qq)
    );

    
  }, [rows, q]);

  // icon for the current level (Floors / Zones / Racks / Shelves)
const TypeIcon = ICONS[type] || Building2;
const lastCrumbId = crumbs.length ? crumbs[crumbs.length - 1].id : null;
  return (
    <div className="p-wrap loc-wrap">
      <style>{styles}</style>

      {/* Header */}
      <div className="loc-title">Inventory Locations</div>

      {/* Toolbar (no "New" button anymore) */}
      <div className="loc-toolbar">
        <div className="loc-left">
          <div className="loc-pill">
            Floors <span className="count">{stats.floors}</span>
          </div>
          <div className="loc-pill">
            Zones <span className="count">{stats.zones}</span>
          </div>
          <div className="loc-pill">
            Racks <span className="count">{stats.racks}</span>
          </div>
          <div className="loc-pill">
            Shelves <span className="count">{stats.shelves}</span>
          </div>
        </div>

        <div className="loc-right">
          <div className="loc-search">
            <input
              ref={searchRef}
              placeholder={`Search ${label(type).toLowerCase()}s… (name / code)`}
              value={q}
              onChange={(e)=>setQ(e.target.value)}
              aria-label="Search locations"
            />
            <div className="icon"><Search /></div>
          </div>

          <select
            className="loc-select"
            value={active}
            onChange={(e) => setActive(e.target.value)}
            title="Filter Active/Archived"
          >
            <option value="true">Active</option>
            <option value="all">All</option>
            <option value="false">Archived</option>
          </select>

          <button className="btn ghost sm" onClick={load} title="Refresh">
            <RefreshCw /> Refresh
          </button>
        </div>
      </div>

{/* Breadcrumbs (inline, spaced) */}
<nav className="loc-crumbs" aria-label="breadcrumb">
  <button className="crumb link" onClick={goRoot}>
    <Building2 size={14} /> Floors
  </button>
  {crumbs.map((c) => {
    const Ico = ICONS[c.type] || Building2;
    const isCurrent = c.id === lastCrumbId;
    return (
      <React.Fragment key={c.id}>
        <span className="sep">›</span>
        <button
          className={`crumb ${isCurrent ? 'current' : 'link'}`}
          onClick={isCurrent ? undefined : () => { setParentId(c.id); setType(NEXT[c.type] || 'SHELF'); }}
          title={c.full_code ? `${c.name} (${c.full_code})` : c.name}
        >
          <Ico size={14} /> {c.name}
        </button>
      </React.Fragment>
    );
  })}
</nav>

     {/* Section line (title + count) */}
<div className="loc-section-bar">
  <TypeIcon size={16} color="#6B7280" />
  <div className="title">{pluralLabel(type)}</div>
  <span className="num">{displayRows.length}</span>
</div>

      {/* Grid */}
      {loading && (
        <div className="loc-loading">Loading…</div>
      )}

      {!loading && displayRows.length === 0 && (
        <div className="loc-empty">No {label(type).toLowerCase()}s.</div>
      )}

      {!loading && displayRows.length > 0 && (
        <div className="loc-grid">
          {displayRows.map((r) => {
            const Icon = ICONS[r.type] || Building2;
            const c = COLORS[r.type] || COLORS.FLOOR;
            const next = NEXT[r.type];
            const childCount = next ? (childCounts[r.id] ?? 0) : 0;



            return (
              <div key={r.id} className="loc-card" title={r.full_code || r.name}>
                {/* actions */}
                <div className="loc-actions">
                  {next && (
                    <button className="loc-ico-btn" title={`Open ${label(next).toLowerCase()}s`} onClick={() => goInto(r)}>
                      <ChevronRight size={18}/>
                    </button>
                  )}
                  <button className="loc-ico-btn" title="Rename" onClick={() => onRename(r)}>
                    <Pencil size={18}/>
                  </button>
                  {r.is_active ? (
                    <button className="loc-ico-btn loc-ico-danger" title="Archive" onClick={() => onArchive(r)}>
                      <Trash2 size={18}/>
                    </button>
                  ) : (
                    <button className="loc-ico-btn" title="Restore" onClick={() => onRestore(r)}>
                      <RotateCcw size={18}/>
                    </button>
                  )}
                </div>

                {/* icon */}
                <div className="loc-iconbox" style={{ background:c.bg, borderColor:c.border }}>
                  <Icon size={26} color={c.fg}/>
                </div>

                {/* name + meta */}
                <div className="loc-name">{r.name}</div>

                <div className="loc-meta">
                  {NEXT[r.type] ? (
                    <span>{childCount} {label(NEXT[r.type]).toLowerCase()}{childCount === 1 ? '' : 's'}</span>
                  ) : (
                    <span>&nbsp;</span>
                  )}
                </div>

                <div className={`loc-status ${r.is_active ? 'loc-active' : 'loc-arch'}`}>
                  {r.is_active ? (<><CheckCircle2 size={16}/> Active</>) : (<><XCircle size={16}/> Archived</>)}
                </div>
              </div>
            );
          })}

          {/* ADD tile (dotted box) */}
          {active !== 'false' && (
            <button
              type="button"
              className="loc-card loc-card-add"
              title={`Add ${label(type).toLowerCase()}`}
              onClick={onCreate}
            >
              <div className="loc-add-plus">
                <Plus size={28}/>
              </div>
              <div className="loc-add-label">Add {label(type)}</div>
            </button>
          )}
        </div>
      )}

      {err && (
        <div className="p-card" style={{ color: '#B91C1C', marginTop: 12 }}>
          {err}
        </div>
      )}
    </div>
  );
}