// src/pages/GrnChecklist.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
 import { ClipboardList, PlayCircle, ArrowLeft, Plus, Upload, Trash2, Save } from 'lucide-react';
import { getGrn, updateGrnHeader, grnStart, GRN_BASE, grnAttach, updateGrnLine, exportPO, addGrnLine } from '../api.js';

/* ---------- tiny utils ---------- */
const pad = (n) => String(n).padStart(2, '0');
const nowLocalParts = () => {
  const d = new Date();
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return { date, time };
};
const localDateTimeToISO = (dateStr, timeStr) => {
  if (!dateStr || !timeStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
  return dt.toISOString();
};

const toYMD = (v) => {
  if (!v) return '';
  const dt = new Date(v);
  if (Number.isNaN(dt.getTime())) return String(v).slice(0, 10);
  return `${dt.getFullYear()}-${pad(dt.getMonth()+1)}-${pad(dt.getDate())}`;
};
// tiny utils (add this)
const pickArr = (r) =>
  Array.isArray(r)
    ? r
    : (r?.data ?? r?.lines ?? r?.rows ?? r?.items ?? r?.results ?? []);

const readUserName = () =>
  (window?.APP_USER?.display_name ??
   window?.APP_USER?.name ??
   window?.CURRENT_USER?.name ??
   '');

const readUserId = () =>
  (window?.APP_USER?.id ??
   window?.CURRENT_USER?.id ??
   null);

/* ---------- local cache for suggestions ---------- */
const lc = {
  get(key, def = []) {
    try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return Array.isArray(v) ? v : def; }
    catch { return def; }
  },
  add(key, value) {
    const v = String(value || '').trim();
    if (!v) return;
    const list = Array.from(new Set([v, ...lc.get(key)]));
    localStorage.setItem(key, JSON.stringify(list.slice(0, 50)));
  }
};

/* ---------- suggestion loader (tries backend, falls back to localStorage) ---------- */
async function fetchSuggestions(kind) {
  try {
    const r = await fetch(`${GRN_BASE}/receiving-points?kind=${encodeURIComponent(kind)}`, { credentials: 'include' });
    if (r.ok) {
      const json = await r.json();
      const arr = Array.isArray(json?.data) ? json.data : (Array.isArray(json) ? json : []);
      const names = arr.map((x) => String(x?.name ?? x).trim()).filter(Boolean);
      return Array.from(new Set(names));
    }
  } catch {}
  return lc.get(kind === 'area' ? 'sims.grn.receivingAreas' : 'sims.grn.dockGates', []);
}




/* ---------- ComboInput (controlled: free-type + suggestions) ---------- */
function ComboInput({ value, onChange, placeholder, suggestions = [], disabled }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    const close = (e) => { if (!rootRef.current) return; if (!rootRef.current.contains(e.target)) setOpen(false); };
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);





  const filtered = React.useMemo(() => {
    const s = String(value || '').toLowerCase();
    const uniq = Array.from(new Set(suggestions.filter(Boolean)));
    return s ? uniq.filter((x) => x.toLowerCase().includes(s)) : uniq;
  }, [value, suggestions]);

  return (
    <div ref={rootRef} style={{ position: 'relative' }}>
      <input
        disabled={disabled}
        value={value || ''}
        onChange={(e)=>{ onChange?.(e.target.value); setOpen(true); }}
        onFocus={()=>setOpen(true)}
        onKeyDown={(e)=>{ if (e.key === 'Enter') { setOpen(false); } }}
        placeholder={placeholder}
        style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' }}
      />
      {open && filtered.length > 0 && !disabled && (
        <div style={{
          position: 'absolute', zIndex: 50, top: '100%', left: 0, right: 0, background: '#fff',
          border: '1px solid #E6E9EE', borderRadius: 8, boxShadow: '0 10px 30px rgba(2,6,23,0.08)',
          maxHeight: 220, overflowY: 'auto', marginTop: 6
        }}>
          {filtered.map((opt, i) => (
            <div
              key={`${opt}-${i}`}
              onMouseDown={(e)=>{ e.preventDefault(); onChange?.(opt); setOpen(false); }}
              style={{ padding: '8px 10px', cursor: 'pointer' }}
            >
              {opt}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- styles ---------- */
const S = {
  page: { padding: 20, fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial', color: '#111827' },
  top: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  backBtn: { display: 'inline-flex', alignItems: 'center', gap: 8, border: '1px solid #E6E9EE', background: '#fff', borderRadius: 8, padding: '8px 12px', cursor: 'pointer' },
  title: { fontSize: 22, fontWeight: 800 },
  // ⬇️ Gap between each box/card
  card: { border: '1px solid #E6E9EE', borderRadius: 8, background: '#fff', marginBottom: 16 },
  head: { padding: 10, borderBottom: '1px solid #F3F4F6', display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 },
  body: { padding: 10 },
  small: { fontSize: 12, color: '#6B7280' },
  row: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 },
  row3: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 8 },
  inline: { display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 },
  btn: { padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700 },
  primary: { padding: '10px 14px', borderRadius: 8, border: 'none', background: '#4F46E5', color: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700 },
  addBtn: { padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#F9FAFB', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700 },
    bigCheck: {
    width: 18,
    height: 18,
    transform: 'scale(1.35)',
    transformOrigin: 'left top',
    accentColor: '#10B981', // nice green tick
    cursor: 'pointer',
  },
  rowOk: {
    background: '#ECFDF5',  // light green
  }
};

// ---- GRN media helpers ----
const mediaStreamBase = GRN_BASE.replace(/\/grn$/, '/media-grn'); // GET /purchase/media-grn/<key>
const grnUploadURL = (grnId) =>
  GRN_BASE.replace(/\/purchase\/grn$/, `/purchase/media/upload-grn?grnId=${encodeURIComponent(grnId)}`);
const grnMediaURL = (key) => `${mediaStreamBase}/${encodeURIComponent(key)}`;


// ---- API: get existing GRN lines (for resume) ----
async function fetchGrnLines(grnId) {
  try {
    const r = await fetch(`${GRN_BASE}/${encodeURIComponent(grnId)}/lines`, {
      credentials: 'include',
    });
    if (!r.ok) return [];
    const json = await r.json().catch(() => ({}));
    const arr = pickArr(json);
    // normalize minimal fields we need
    return arr
      .map((L) => ({
        ...L,
        id: L.id ?? L.line_id ?? L.grn_line_id,   // be forgiving
        _fromPo: false,
        po_qty: Number(L.po_qty ?? L.qty ?? 0),
        received_qty: Number(L.received_qty ?? 0),
        accepted_qty: Number(L.accepted_qty ?? 0),
      }))
      .filter((x) => x.id != null);
  } catch {
    return [];
  }
}





export default function GrnChecklist() {
  const { grnId } = useParams();
  const navigate = useNavigate();

  const [poSnapshot, setPoSnapshot] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [err, setErr]         = useState('');
  const [grn, setGrn]         = useState(null);

  // suggestions + controlled input values
  const [areaOpts, setAreaOpts] = useState([]);
  const [dockOpts, setDockOpts] = useState([]);
  const [areaValue, setAreaValue] = useState('');
  const [dockValue, setDockValue] = useState('');

  const [uploading, setUploading] = useState(false);
  const [attachErr, setAttachErr] = useState('');
  const [sealUploading, setSealUploading] = useState(false);
  const [sealAttachErr, setSealAttachErr] = useState('');

  const [lines, setLines] = useState([]);
  const [linesLoading, setLinesLoading] = useState(true);
  const [linesErr, setLinesErr] = useState('');
const [expanded, setExpanded] = useState(() => new Set());
  const isOpen = (id) => expanded.has(id);
  const setOpen = (id, on) =>
        setExpanded(prev => { const n = new Set(prev); on ? n.add(id) : n.delete(id); return n; });
  const [okRows, setOkRows] = useState(() => new Set());
  const markRowOk = (id) =>
    setOkRows(prev => { const n = new Set(prev); n.add(id); return n; });
const fieldRefs = useRef({});
const setFieldRef = (id, key) => (el) => {
  if (!fieldRefs.current[id]) fieldRefs.current[id] = {};
  fieldRefs.current[id][key] = el;
};
const seededOnceRef = useRef(false);
const receiverNameRef = useRef(null);



  // date/time split
  const initParts = (() => {
    if (grn?.received_at) {
      const dt = new Date(grn.received_at);
      return { date: `${dt.getFullYear()}-${pad(dt.getMonth()+1)}-${pad(dt.getDate())}`, time: `${pad(dt.getHours())}:${pad(dt.getMinutes())}` };
    }
    return nowLocalParts();
  })();
  const [recDate, setRecDate] = useState(initParts.date);
  const [recTime, setRecTime] = useState(initParts.time);

  // --- Box B: per-field "Is this correct?" toggles ---
  const [okSupName, setOkSupName]   = useState(true);
  const [okSupAddr, setOkSupAddr]   = useState(true);
  const [okInvNo, setOkInvNo]       = useState(true);
  const [okInvDate, setOkInvDate]   = useState(true);
  const [okInvAmt, setOkInvAmt]     = useState(true);
 // inside GrnChecklist component (top-level hooks)
 const creatingForPo = useRef(new Set()); // po_line_id being created right now
  const editable = useMemo(() => {
    const s = String(grn?.status || '').toLowerCase();
    return s === 'in-progress' || s === 'inprogress';
  }, [grn?.status]);


  

  // load GRN + suggestions
  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true); setErr('');
      try {
        const H = await getGrn(grnId);
        if (!alive) return;
        const header = H?.data ?? H ?? {};
        setGrn(header);

        // prime inputs from header
        const areaName = header?.receiving_area?.name || header?.warehouse_area || '';
        const dockName = header?.dock_gate?.name || header?.dock_gate || '';
        setAreaValue(areaName);
        setDockValue(dockName);

        const dt = header?.received_at ? new Date(header.received_at) : null;
        if (dt) {
          setRecDate(`${dt.getFullYear()}-${pad(dt.getMonth()+1)}-${pad(dt.getDate())}`);
          setRecTime(`${pad(dt.getHours())}:${pad(dt.getMinutes())}`);
        } else {
          const n = nowLocalParts();
          setRecDate(n.date); setRecTime(n.time);
        }
      } catch (e) {
        if (!alive) return;
        setErr(e?.message || 'Failed to load GRN header');
      } finally {
        if (alive) setLoading(false);
      }
    })();

    (async () => {
      const [areas, docks] = await Promise.all([fetchSuggestions('area'), fetchSuggestions('dock')]);
      if (!alive) return;
      setAreaOpts(areas);
      setDockOpts(docks);
    })();

    return () => { alive = false; };
  }, [grnId]);

// Always load full PO header for fallbacks (invoice/po dates, totals)
useEffect(() => {
  const poId = grn?.po?.id || grn?.po_id;
  if (!poId || poSnapshot) return; // already have it
  let alive = true;
  (async () => {
    try {
      const resp = await exportPO(poId);
      if (!alive) return;
      setPoSnapshot(resp?.data ?? resp ?? null);
    } catch {}
  })();
  return () => { alive = false; };
}, [grn?.po?.id, grn?.po_id, poSnapshot]);



/* Load existing GRN lines first (resume), else seed from PO ONCE */
useEffect(() => {
  let alive = true;
  (async () => {
    if (!grn || seededOnceRef.current) return;
    setLinesLoading(true); setLinesErr('');
    try {
      // 1) Try pulling lines that were already saved in DB
      const existing = await fetchGrnLines(grnId);
      if (!alive) return;
      if (existing.length > 0) {
        setLines(existing);
        seededOnceRef.current = true;
        return;
      }

      // 2) Fallback to seeding from PO if there are no saved GRN lines
      const poId = grn?.po?.id || grn?.po_id;
      if (!poId) { setLines([]); seededOnceRef.current = true; return; }

      const resp = await exportPO(poId);
      if (!alive) return;
      const data = resp?.data ?? resp ?? {};
      setPoSnapshot(data);
      const poLines = Array.isArray(data.lines) ? data.lines : [];

      const seeded = poLines.map((L) => ({
        id: `po-${L.id}`,
        _fromPo: true,
        po_line_id: L.id,
        po_qty: Number(L.qty || 0),
        received_qty: 0,
        accepted_qty: 0,
        rejected_qty: 0,
        invoice_item_name: null,
        po_line: {
          id: L.id,
          product_name: L.product_name,
          item_name: L.item_name,
          description: L.description,
          product_sku: L.product_sku,
          item_code: L.item_code,
          sku: L.sku,
          unit_price: L.unit_price,
          color: L.color ?? L.colour ?? L.variant_color ?? (L?.attributes?.color || L?.attributes?.colour) ?? null,
          hsn:      L.hsn ?? L.hsn_code ?? L.hsn_sac ?? null,
          hsn_code: L.hsn_code ?? L.hsn ?? L.hsn_sac ?? null,
          tax_pct:  L.tax_pct ?? L.gst_pct ?? L.gst_rate ?? L.tax_rate ?? null,
          gst_pct:  L.gst_pct ?? L.tax_pct ?? L.gst_rate ?? L.tax_rate ?? null,
        },
      }));

      setLines(seeded);
    } catch (e) {
      if (!alive) return;
      setLinesErr(e?.message || 'Failed to load lines');
      setLines([]);
    } finally {
      if (alive) {
        seededOnceRef.current = true;
        setLinesLoading(false);
      }
    }
  })();
  return () => { alive = false; };
}, [grnId, grn]);

  async function patchHeader(patch) {
    setSaving(true);
    try {
      const res = await updateGrnHeader(grnId, patch);
      const next = res?.data ?? res ?? patch;

      if (Object.prototype.hasOwnProperty.call(patch, 'receiving_area')) {
        lc.add('sims.grn.receivingAreas', patch.receiving_area);
        setAreaOpts((x) => Array.from(new Set([patch.receiving_area, ...x])));
        setAreaValue(patch.receiving_area);
      }
      if (Object.prototype.hasOwnProperty.call(patch, 'dock_gate')) {
        lc.add('sims.grn.dockGates', patch.dock_gate);
        setDockOpts((x) => Array.from(new Set([patch.dock_gate, ...x])));
        setDockValue(patch.dock_gate);
      }

      setGrn((g) => ({ ...(g || {}), ...(next?.data ?? next) }));
    } catch (e) {
      alert(e?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  }



// use invoice overrides first
const resolveHSN = (ln) =>
  ln?.invoice_hsn_code ??
  ln?.po_line?.hsn ?? ln?.po_line?.hsn_code ?? ln?.po_line?.hsn_sac ??
  ln?.hsn ?? ln?.hsn_code ?? '';

const resolveGST = (ln) => {
  const v =
    ln?.invoice_gst_pct ??
    ln?.po_line?.tax_pct ?? ln?.po_line?.gst_pct ?? ln?.po_line?.gst_rate ?? ln?.po_line?.tax_rate ??
    ln?.gst_pct ?? ln?.gst_rate ?? ln?.tax_pct ?? ln?.tax_rate;
  return (v === '' || v == null) ? '' : Number(v);
};


  // “Add” buttons — directly create by calling updateHeader (ensureReceivingPoint will find-or-create)
  const canAddArea = useMemo(() => {
    const v = String(areaValue || '').trim();
    if (!v) return false;
    return !areaOpts.some((x) => x.toLowerCase() === v.toLowerCase());
  }, [areaValue, areaOpts]);

  const canAddDock = useMemo(() => {
    const v = String(dockValue || '').trim();
    if (!v) return false;
    return !dockOpts.some((x) => x.toLowerCase() === v.toLowerCase());
  }, [dockValue, dockOpts]);

  async function addArea() {
    const name = String(areaValue || '').trim();
    if (!name) return;
    await patchHeader({ receiving_area: name }); // server will create receiving_points row if new
  }

  async function addDock() {
    const name = String(dockValue || '').trim();
    if (!name) return;
    await patchHeader({ dock_gate: name }); // server will create receiving_points row if new
  }

  // apply split date/time to server
  async function saveReceivedAt(dateStr, timeStr) {
    const iso = localDateTimeToISO(dateStr, timeStr);
    if (!iso) return;
    await patchHeader({ received_at: iso });
  }

  // ---- Attachments (upload to S3 via gateway, then save keys on GRN) ----
  async function handleUploadFiles(files) {
    if (!files || !files.length) return;
    setAttachErr('');
    setUploading(true);
    try {
      const url = grnUploadURL(grnId);
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch(url, {
          method: 'POST',
          credentials: 'include',
          body: fd,
        });
        if (!res.ok) {
          const txt = await res.text().catch(() => 'Upload failed');
          throw new Error(txt || 'Upload failed');
        }
        const json = await res.json().catch(() => ({}));
        const key = json?.key || json?.Key || json?.data?.key;
        if (!key) throw new Error('No key returned from upload');
        await grnAttach(grnId, { add: [key] });
        setGrn((g) => {
          const prev = Array.isArray(g?.attachments) ? g.attachments : [];
          return { ...(g || {}), attachments: Array.from(new Set([key, ...prev])) };
        });
      }
    } catch (e) {
      setAttachErr(e?.message || 'Attachment upload failed');
    } finally {
      setUploading(false);
    }
  }

    // ---- Seal photos upload (when seal_intact = false)
  async function handleUploadSealFiles(files) {
    if (!files || !files.length) return;
    setSealAttachErr('');
    setSealUploading(true);
    try {
      const url = grnUploadURL(grnId);
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch(url, { method: 'POST', credentials: 'include', body: fd });
        if (!res.ok) { throw new Error(await res.text().catch(()=>'Upload failed')); }
        const json = await res.json().catch(() => ({}));
        const key = json?.key || json?.Key || json?.data?.key;
        if (!key) throw new Error('No key returned from upload');
        await grnAttach(grnId, { add: [key] }); // reuse attachments for now
        setGrn((g) => {
         const prev = Array.isArray(g?.attachments) ? g.attachments : [];
   return { ...(g || {}), attachments: Array.from(new Set([key, ...prev])) };
        });
      }
    } catch (e) {
      setSealAttachErr(e?.message || 'Seal photo upload failed');
    } finally {
      setSealUploading(false);
    }
  }

  async function removeSealPhoto(key) {
    if (!key) return;
    try {
      await grnAttach(grnId, { remove: [key], field: 'seal_photos' });
      setGrn((g) => {
        const prev = Array.isArray(g?.seal_photos) ? g.seal_photos : [];
        return { ...(g || {}), seal_photos: prev.filter((k) => k !== key) };
      });
    } catch (e) {
      alert(e?.message || 'Remove failed');
    }
  }

  async function removeAttachment(key) {
    if (!key) return;
    try {
      await grnAttach(grnId, { remove: [key] });
      setGrn((g) => {
        const prev = Array.isArray(g?.attachments) ? g.attachments : [];
        return { ...(g || {}), attachments: prev.filter((k) => k !== key) };
      });
    } catch (e) {
      alert(e?.message || 'Remove failed');
    }
  }

    // ---- Line helpers for Box D ----
 function updLineLocal(id, patchOrFull) {
  setLines((ls) => ls.map((l) => {
    if (l.id !== id) return l;
    const next = { ...l, ...patchOrFull };
    // Preserve nested PO data if backend didn’t return it
    if (!next.po_line && l.po_line) next.po_line = l.po_line;
    if (next.po_qty == null && l.po_qty != null) next.po_qty = l.po_qty;
    if (!('invoice_item_name' in next) && ('invoice_item_name' in l)) {
      next.invoice_item_name = l.invoice_item_name;
    }
    return next;
  }));
}
async function saveLineField(line, patch, opts = {}) {
  const { openAfterCreate = false } = opts;
  try {
    if (line._fromPo) {
          // 0) If a real line already exists for this PO line, just update it
      const existing = lines.find(
        (l) => !l._fromPo && (l.po_line_id === line.po_line_id)
      );
      if (existing) {
        const updated = await updateGrnLine(grnId, existing.id, patch);
        const real = updated?.data ?? updated ?? {};
        // Remove the placeholder row and keep the real one
        setLines((ls) =>
          ls
            .filter((l) => l.id !== line.id)
            .map((l) => (l.id === existing.id
              ? { ...existing, ...real, po_line: real.po_line || existing.po_line }
              : l))
        );
        // Preserve dropdown open state
        if (isOpen(line.id) || openAfterCreate) {
          setExpanded((prev) => {
            const n = new Set(prev);
            n.delete(line.id);
            n.add(existing.id);
            return n;
          });
        }
        return;
      }

      // 1) Prevent double create for the same PO line
      if (creatingForPo.current.has(line.po_line_id)) return;
      creatingForPo.current.add(line.po_line_id);
      
      
      
      
      
      
      
      
      // read current open state (may still be false if called in same tick)
      const wasOpen = isOpen(line.id) || openAfterCreate;

      const body = {
        po_line_id: line.po_line_id,
        po_qty: line.po_qty,
        invoice_item_name: (line.invoice_item_name ?? null),
        ...patch,
      };

      const created = await addGrnLine(grnId, body);
      const real = created?.data ?? created ?? {};

      const merged = {
        ...line,
        ...real,
        _fromPo: false,
        po_line: line.po_line || real.po_line,
        po_qty: line.po_qty ?? real.po_qty,
      };

      setLines((ls) => ls.map((l) => (l.id === line.id ? merged : l)));

      // keep dropdown state and any "OK" marking when id changes
      if (wasOpen) {
        setExpanded(prev => {
          const n = new Set(prev);
          n.delete(line.id);
          n.add(merged.id);
          return n;
        });
      }
      setOkRows(prev => {
        if (!prev.has(line.id)) return prev;
        const n = new Set(prev);
        n.delete(line.id);
        n.add(merged.id);
        return n;
      });
      return;
    }

    // existing GRN line
    const updated = await updateGrnLine(grnId, line.id, patch);
    const real = updated?.data ?? updated ?? {};
    updLineLocal(line.id, {
      ...real,
      po_line: real.po_line || line.po_line,
      po_qty: real.po_qty ?? line.po_qty,
    });
  } catch (e) {
    alert(e?.message || 'Save failed');
    } finally {
    if (line?._fromPo && line?.po_line_id) {
      creatingForPo.current.delete(line.po_line_id);
    }
  }
}
async function uploadLinePhotos(line, files) {
  if (!files?.length) return;
  const url = grnUploadURL(grnId);
  const newKeys = [];
  for (const file of files) {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch(url, { method: 'POST', credentials: 'include', body: fd });
    if (!res.ok) throw new Error(await res.text().catch(()=>'Upload failed'));
    const json = await res.json().catch(()=> ({}));
    const key = json?.key || json?.Key || json?.data?.key;
    if (key) newKeys.push(key);
  }

  if (line._fromPo) {
    const created = await addGrnLine(grnId, { po_line_id: line.po_line_id, po_qty: line.po_qty, photos: newKeys });
    const real = created?.data ?? created;
    setLines((ls) => ls.map((l) => (l.id === line.id ? real : l)));
    return;
  }

  const merged = Array.from(new Set([...(Array.isArray(line.photos) ? line.photos : []), ...newKeys]));
  const updated = await updateGrnLine(grnId, line.id, { photos: merged });
  updLineLocal(line.id, updated?.data ?? updated);
}

async function saveLineAll(line) {
  try {
    const refs = fieldRefs.current[line.id] || {};
    const num = (el) => (el && el.value !== '' ? Number(el.value) : null);
    const str = (el) => String(el?.value ?? '').trim();

    const received = num(refs.received);
    const accepted = num(refs.accepted);
    const color = str(refs.color);

    const priceOk = !!(refs.price_ok?.checked);
    const gstOk   = !!(refs.gst_ok?.checked);
    const hsnOk   = !!(refs.hsn_ok?.checked);

    // ---- validations (compulsory when received > 0) ----
    if ((received ?? 0) > 0 && accepted == null) {
      alert('Accepted Qty is required when Received Qty > 0');
      refs.accepted?.focus(); return;
    }
    if ((received ?? 0) > 0 && !priceOk && (refs.invoice_price?.value === '')) {
      alert('Invoice Unit Price is required (or tick Price OK).');
      refs.invoice_price?.focus(); return;
    }
    if ((received ?? 0) > 0 && !gstOk && (refs.invoice_gst?.value === '')) {
      alert('GST % is required (or tick GST OK).');
      refs.invoice_gst?.focus(); return;
    }
    if ((received ?? 0) > 0 && !hsnOk && (str(refs.invoice_hsn) === '')) {
      alert('HSN is required (or tick HSN OK).');
      refs.invoice_hsn?.focus(); return;
    }


    const quality =
  refs.quality && refs.quality.value !== ''
    ? Math.max(0, Math.min(10, Number(refs.quality.value)))
    : null;

    const patch = {
  received_qty: received ?? 0,
  accepted_qty: accepted ?? 0,
  rejected_qty: Math.max(0, ((received ?? 0) - (accepted ?? 0))),
  quality_score: quality,
  // item name match
  invoice_item_name: (refs.match_yes?.checked) ? null : (str(refs.invoice_item_name) || ''),
  // correctness toggles + invoice overrides
  price_ok: priceOk,
  gst_ok: gstOk,
  hsn_ok: hsnOk,
  invoice_unit_price: priceOk ? null : num(refs.invoice_price),
  invoice_gst_pct:   gstOk   ? null : num(refs.invoice_gst),
  invoice_hsn_code:  hsnOk   ? null : (str(refs.invoice_hsn) || null),
  color: color || null, // <— add this (or invoice_color if your API uses that)
};

    await saveLineField(line, patch, { openAfterCreate: true });
    markRowOk(line.id);
    setOpen(line.id, false);
  } catch (e) {
    alert(e?.message || 'Save failed');
  }
}


const saveAndExit = async () => {
  // Persist any open row edits (values typed but not “Update”-clicked)
  for (const id of Array.from(expanded)) {
    const ln = lines.find((l) => l.id === id);
    if (ln) {
      try { await saveLineAll(ln); } catch {}
    }
  }

  const iso = localDateTimeToISO(recDate, recTime);
const rxName = (receiverNameRef.current?.value || '').trim();
await patchHeader({
  status: 'In-Progress',
  receiving_area: areaValue || null,
  dock_gate: dockValue || null,
  receiver_name: rxName || null,
  ...(iso ? { received_at: iso } : {}),
});

  const poId = grn?.po?.id || grn?.po_id;
  navigate('/grn', {
    state: { forceGrnForPo: { po_id: poId, grn_id: Number(grnId) } },
  });
};
  // Start or resume
  async function startOrResume() {
    if (!grn) return;
    try {
      await patchHeader({ status: 'In-Progress' });
      return;
    } catch {}
    try {
      const poId = grn?.po?.id || grn?.po_id;
      if (!poId) throw new Error('PO id missing; cannot start. Use Dashboard.');
      const started = await grnStart({
  po_id: poId,
  receiving_area: areaValue || null,
  dock_gate: dockValue || null,
 receiver_name: (receiverNameRef.current?.value || userName || '').trim() || null,
  docs_complete: grn?.docs_complete ?? false,
  notes: grn?.notes || null,
});
      const newId = started?.id || started?.grn_id;
      if (!newId) throw new Error('No GRN id returned from /grn/start');
      navigate(`/grn/${newId}/checklist`);
    } catch (e) {
      alert(e?.message || 'Cannot start GRN here. Use Dashboard → Start.');
    }
  }

  if (!grnId || grnId === 'undefined') return <div className="p-4 text-red-600">Invalid GRN id</div>;
  if (loading) return <div style={{ padding: 16 }}>Loading…</div>;
  if (err) return <div style={{ padding: 16, color: '#B91C1C' }}>{err}</div>;

  const userName = readUserName();
  const poLabel = grn?.po?.po_number || grn?.po_number || grn?.po_id || '';
// ⬇️ NEW: fallback values from PO

const prefInvNo =
  (grn?.invoice_no && String(grn.invoice_no).trim()) ||
  poSnapshot?.invoice_no ||
  poSnapshot?.supplier_invoice_no ||
  poSnapshot?.bill_no ||
  grn?.po?.invoice_no ||
  grn?.po?.supplier_invoice_no ||
  grn?.po?.bill_no ||
  grn?.po?.po_number_code ||
  grn?.po?.po_number ||
  grn?.po?.po_code ||
  grn?.po?.local_purchase_po_number ||
  '';

const prefInvDateRaw =
  grn?.invoice_date ||
  poSnapshot?.invoice_date ||
  poSnapshot?.supplier_invoice_date ||
  poSnapshot?.bill_date ||
  poSnapshot?.invoice?.date ||
  // ↓ add PO date fallbacks
  poSnapshot?.po_date ||
  grn?.po?.po_date ||
  grn?.po?.invoice_date ||
  grn?.po?.supplier_invoice_date ||
  grn?.po?.bill_date ||
  grn?.po?.invoice?.date ||
  '';

const prefInvDate = toYMD(prefInvDateRaw);

const prefInvAmt =
  (grn?.invoice_amount ??
   poSnapshot?.grand_total ??
   grn?.po?.grand_total ??
   '');
  return (
    <div style={S.page}>
      {/* top bar */}
      <div style={S.top}>
        <button style={S.backBtn} onClick={() => navigate('/grn')}>
          <ArrowLeft size={16}/> Back
        </button>
        <div style={S.title}>GRN Checklist — PO {poLabel} — Box A</div>
        <div style={{ display: 'flex', gap: 8 }}>
           {editable && (
   <button
     disabled={saving}
     style={{ ...S.primary, background: '#F59E0B' }}  
     onClick={saveAndExit}
   >
     <Save size={16}/> Save & Exit
   </button>
 )}
          {!editable && String(grn?.status || '').toLowerCase() !== 'received' && (
            <button disabled={saving} style={S.primary} onClick={startOrResume}>
              <PlayCircle size={16}/> Start GRN
            </button>
          )}
        </div>
      </div>

      {/* Box A — Receiving Header */}
      <div style={S.card}>
        <div style={S.head}><ClipboardList size={16}/> Receiving Header</div>
        <div style={S.body}>
          <div style={{ ...S.small, marginBottom: 8 }}>
            Status: <strong>{String(grn?.status || 'draft').toUpperCase()}</strong>
          </div>

          {/* Row 1a: Date + Time (separate) */}
          <div style={S.row3}>
            <div>
              <div style={S.small}>Receiving Date</div>
              <input
                type="date"
                disabled={!editable}
                value={recDate || ''}
                onChange={(e) => {
                  const v = e.target.value; setRecDate(v);
                  saveReceivedAt(v, recTime);
                }}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' }}
              />
            </div>
            <div>
              <div style={S.small}>Receiving Time</div>
              <input
                type="time"
                disabled={!editable}
                value={recTime || ''}
                onChange={(e) => {
                  const v = e.target.value; setRecTime(v);
                  saveReceivedAt(recDate, v);
                }}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' }}
              />
            </div>
           <div>
  <div style={S.small}>Receiver Name</div>
  <input
    key={`rx-${grn?.receiver_name ?? ''}`}
    ref={receiverNameRef}
    disabled={!editable}
    defaultValue={grn?.receiver_name ?? userName ?? ''}
    placeholder="Enter receiver’s name"
    onBlur={() => {
      const v = (receiverNameRef.current?.value || '').trim();
      patchHeader({ receiver_name: v || null });
    }}
    style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' }}
  />
</div>
          </div>

          {/* Row 2: Warehouse/Area + Dock/Gate (free-type with suggestions + ADD buttons) */}
          <div style={S.row}>
            <div>
              <div style={S.small}>Warehouse / Receiving Area</div>
              <div style={S.inline}>
                <ComboInput
                  disabled={!editable}
                  value={areaValue}
                  placeholder="eg. WH-1 / Bay-B"
                  suggestions={areaOpts}
                  onChange={setAreaValue}
                />
                <button
                  type="button"
                  disabled={!editable || !canAddArea}
                  onClick={addArea}
                  title={canAddArea ? 'Add to database' : 'Already exists'}
                  style={{ ...S.addBtn, opacity: (!editable || !canAddArea) ? 0.6 : 1 }}
                >
                  <Plus size={14}/> Add
                </button>
              </div>
            </div>

            <div>
              <div style={S.small}>Dock / Gate</div>
              <div style={S.inline}>
                <ComboInput
                  disabled={!editable}
                  value={dockValue}
                  placeholder="eg. Dock-3"
                  suggestions={dockOpts}
                  onChange={setDockValue}
                />
                <button
                  type="button"
                  disabled={!editable || !canAddDock}
                  onClick={addDock}
                  title={canAddDock ? 'Add to database' : 'Already exists'}
                  style={{ ...S.addBtn, opacity: (!editable || !canAddDock) ? 0.6 : 1 }}
                >
                  <Plus size={14}/> Add
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Box B — Supplier Documents (Confirm & Override per field) */}
      <div style={S.card}>
        <div style={S.head}><ClipboardList size={16}/> Supplier Documents</div>
        <div style={S.body}>
          {/* Supplier snapshot display */}
          <div style={S.row}>
            <div>
              <div style={S.small}>Supplier Name (from PO)</div>
              <input
                readOnly
                value={grn?.supplier_name || ''}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#F9FAFB' }}
              />
              {/* Ask: Is this correct? */}
              <div style={{ ...S.small, marginTop: 6 }}>Is this correct?</div>
              <div style={{ display: 'flex', gap: 12, marginTop: 6 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="radio"
                    name="ok_sup_name"
                    disabled={!editable}
                    checked={okSupName}
                    onChange={() => setOkSupName(true)}
                  />
                  Yes
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="radio"
                    name="ok_sup_name"
                    disabled={!editable}
                    checked={!okSupName}
                    onChange={() => setOkSupName(false)}
                  />
                  No
                </label>
              </div>
              {/* If "No", allow override and save to GRN header onBlur */}
              {!okSupName && (
                <input
                  disabled={!editable}
                  defaultValue={grn?.supplier_name || ''}
                  placeholder="Enter corrected supplier name"
                  onBlur={(e) => { const v = e.target.value; if (v) patchHeader({ supplier_name: v }); }}
                  style={{ width: '100%', marginTop: 6, padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' }}
                />
              )}
            </div>

            <div>
              <div style={S.small}>Supplier Address (from PO)</div>
              <input
                readOnly
                value={grn?.supplier_bill_address || ''}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#F9FAFB' }}
              />
              <div style={{ ...S.small, marginTop: 6 }}>Is this correct?</div>
              <div style={{ display: 'flex', gap: 12, marginTop: 6 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="radio"
                    name="ok_sup_addr"
                    disabled={!editable}
                    checked={okSupAddr}
                    onChange={() => setOkSupAddr(true)}
                  />
                  Yes
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="radio"
                    name="ok_sup_addr"
                    disabled={!editable}
                    checked={!okSupAddr}
                    onChange={() => setOkSupAddr(false)}
                  />
                  No
                </label>
              </div>
              {!okSupAddr && (
                <textarea
                  disabled={!editable}
                  defaultValue={grn?.supplier_bill_address || ''}
                  placeholder="Enter corrected supplier address"
                  onBlur={(e) => patchHeader({ supplier_bill_address: e.target.value || null })}
                  rows={3}
                  style={{ width: '100%', marginTop: 6, padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff', resize: 'vertical' }}
                />
              )}
            </div>
          </div>

          {/* Invoice No. / Date / Amount (pre-filled + confirm each) */}
          <div style={S.row3}>
            {/* Invoice No. */}
            <div>
              <div style={S.small}>Invoice No. (from GRN/PO)</div>
              <input
                readOnly
                 value={prefInvNo}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#F9FAFB' }}
              />
              <div style={{ ...S.small, marginTop: 6 }}>Is this correct?</div>
              <div style={{ display: 'flex', gap: 12, marginTop: 6 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="radio"
                    name="ok_inv_no"
                    disabled={!editable}
                    checked={okInvNo}
                    onChange={() => setOkInvNo(true)}
                  />
                  Yes
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="radio"
                    name="ok_inv_no"
                    disabled={!editable}
                    checked={!okInvNo}
                    onChange={() => setOkInvNo(false)}
                  />
                  No
                </label>
              </div>
              {!okInvNo && (
  <input
    disabled={!editable}
    defaultValue={prefInvNo}
    placeholder="Enter invoice number"
                  onBlur={(e) => patchHeader({ invoice_no: e.target.value || null })}
                  style={{ width: '100%', marginTop: 6, padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' }}
                />
              )}
            </div>

            {/* Invoice Date */}
            <div>
              <div style={S.small}>Invoice Date (from GRN/PO)</div>
             <input
  readOnly
  value={prefInvDate}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#F9FAFB' }}
              />
              <div style={{ ...S.small, marginTop: 6 }}>Is this correct?</div>
              <div style={{ display: 'flex', gap: 12, marginTop: 6 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="radio"
                    name="ok_inv_date"
                    disabled={!editable}
                    checked={okInvDate}
                    onChange={() => setOkInvDate(true)}
                  />
                  Yes
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="radio"
                    name="ok_inv_date"
                    disabled={!editable}
                    checked={!okInvDate}
                    onChange={() => setOkInvDate(false)}
                  />
                  No
                </label>
              </div>
              {!okInvDate && (
                <input
                  type="date"
                  disabled={!editable}
                   defaultValue={prefInvDate}
                  onBlur={(e) => patchHeader({ invoice_date: e.target.value || null })}
                  style={{ width: '100%', marginTop: 6, padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' }}
                />
              )}
            </div>

            {/* Invoice Amount */}
            <div>
              <div style={S.small}>Invoice Amount (from GRN/PO)</div>
              <input
                readOnly
                 value={prefInvAmt}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#F9FAFB' }}
              />
              <div style={{ ...S.small, marginTop: 6 }}>Is this correct?</div>
              <div style={{ display: 'flex', gap: 12, marginTop: 6 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="radio"
                    name="ok_inv_amt"
                    disabled={!editable}
                    checked={okInvAmt}
                    onChange={() => setOkInvAmt(true)}
                  />
                  Yes
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="radio"
                    name="ok_inv_amt"
                    disabled={!editable}
                    checked={!okInvAmt}
                    onChange={() => setOkInvAmt(false)}
                  />
                  No
                </label>
              </div>
              {!okInvAmt && (
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={!editable}
                defaultValue={prefInvAmt}
                  placeholder="0.00"
                  onBlur={(e) => {
                    const v = e.target.value;
                    patchHeader({ invoice_amount: v === '' ? null : Number(v) });
                  }}
                  style={{ width: '100%', marginTop: 6, padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' }}
                />
              )}
            </div>
          </div>

          {/* Delivery Note / E-way Bill (only show if already present) */}
          {(grn?.delivery_note_no || grn?.eway_bill_no) && (
            <div style={S.row}>
              {grn?.delivery_note_no && (
                <div>
                  <div style={S.small}>Delivery Note No.</div>
                  <input
                    disabled={!editable}
                    defaultValue={grn.delivery_note_no}
                    onBlur={(e)=> patchHeader({ delivery_note_no: e.target.value || null })}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' }}
                  />
                </div>
              )}
              {grn?.eway_bill_no && (
                <div>
                  <div style={S.small}>E-way Bill No.</div>
                  <input
                    disabled={!editable}
                    defaultValue={grn.eway_bill_no}
                    onBlur={(e)=> patchHeader({ eway_bill_no: e.target.value || null })}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Attachments */}
          <div style={{ marginTop: 8 }}>
            <div style={S.small}>Attachments (PDF / Images)</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
              <label style={{ ...S.btn, cursor: editable ? 'pointer' : 'not-allowed', opacity: editable ? 1 : 0.6 }}>
                <Upload size={16}/> Upload
                <input
                  type="file"
                  multiple
                  accept=".pdf,image/*"
                  disabled={!editable || uploading}
                  onChange={(e)=> { const files = Array.from(e.target.files || []); handleUploadFiles(files); e.target.value=''; }}
                  style={{ display: 'none' }}
                />
              </label>
              {uploading && <span style={S.small}>Uploading…</span>}
              {attachErr && <span style={{ ...S.small, color: '#B91C1C' }}>{attachErr}</span>}
            </div>

            {/* List attachments */}
            <div style={{ marginTop: 8 }}>
              {(Array.isArray(grn?.attachments) ? grn.attachments : []).map((k) => (
                <div key={k} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', border: '1px solid #E6E9EE', borderRadius: 8, marginBottom: 6 }}>
                  <a href={grnMediaURL(k)} target="_blank" rel="noreferrer" style={{ textDecoration: 'none', color: '#111827', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {k}
                  </a>
                  <button
                    type="button"
                    onClick={()=> removeAttachment(k)}
                    disabled={!editable}
                    title="Remove"
                    style={{ ...S.btn, padding: '6px 8px' }}
                  >
                    <Trash2 size={14}/>
                  </button>
                </div>
              ))}
              {(!grn?.attachments || grn.attachments.length === 0) && (
                <div style={{ ...S.small, marginTop: 4 }}>No attachments yet.</div>
              )}
            </div>
          </div>

          {/* Notes */}
          <div style={{ marginTop: 8 }}>
            <div style={S.small}>Notes</div>
            <textarea
              disabled={!editable}
              defaultValue={grn?.notes || ''}
              placeholder="Add any notes for receiving…"
              onBlur={(e)=> patchHeader({ notes: e.target.value || null })}
              rows={3}
              style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff', resize: 'vertical' }}
            />
          </div>
        </div>
      </div>

      


      {/* Box C — Transport Details */}
      <div style={S.card}>
        <div style={S.head}><ClipboardList size={16}/> Transport Details</div>
        <div style={S.body}>
          <div style={S.row3}>
            <div>
              <div style={S.small}>Vehicle No.</div>
              <input
                disabled={!editable}
                defaultValue={grn?.vehicle_no || ''}
                placeholder="e.g. TS09 AB 1234"
                onBlur={(e)=> patchHeader({ vehicle_no: e.target.value || null })}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' }}
              />
            </div>
            <div>
              <div style={S.small}>Transporter</div>
              <input
                disabled={!editable}
                defaultValue={grn?.transporter_name || ''}
                placeholder="Transporter name"
                onBlur={(e)=> patchHeader({ transporter_name: e.target.value || null })}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' }}
              />
            </div>
            <div>
              <div style={S.small}>Driver Contact (optional)</div>
              <input
                disabled={!editable}
                defaultValue={grn?.driver_contact || ''}
                placeholder="Phone"
                onBlur={(e)=> patchHeader({ driver_contact: e.target.value || null })}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' }}
              />
            </div>
          </div>

          <div style={{ marginTop: 8 }}>
            <div style={S.small}>Seal Intact?</div>
            <div style={{ display: 'flex', gap: 16, marginTop: 6 }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="radio"
                  name="seal_intact"
                  disabled={!editable}
                  checked={!!grn?.seal_intact}
                  onChange={() => patchHeader({ seal_intact: true })}
                />
                Yes
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="radio"
                  name="seal_intact"
                  disabled={!editable}
                  checked={!grn?.seal_intact}
                  onChange={() => patchHeader({ seal_intact: false })}
                />
                No
              </label>
            </div>
          </div>

          {/* Photos required if seal not intact */}
          {!grn?.seal_intact && (
            <div style={{ marginTop: 12 }}>
              <div style={S.small}>Photos (required if Seal = No)</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                <label style={{ ...S.btn, cursor: editable ? 'pointer' : 'not-allowed', opacity: editable ? 1 : 0.6 }}>
                  <Upload size={16}/> Upload Photo(s)
                  <input
                    type="file"
                    multiple
                    accept="image/*,.pdf"
                    disabled={!editable || sealUploading}
                    onChange={(e)=> { const files = Array.from(e.target.files || []); handleUploadSealFiles(files); e.target.value=''; }}
                    style={{ display: 'none' }}
                  />
                </label>
                {sealUploading && <span style={S.small}>Uploading…</span>}
                {sealAttachErr && <span style={{ ...S.small, color: '#B91C1C' }}>{sealAttachErr}</span>}
              </div>

              <div style={{ marginTop: 8 }}>
                {(Array.isArray(grn?.seal_photos) ? grn.seal_photos : []).map((k) => (
                  <div key={k} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', border: '1px solid #E6E9EE', borderRadius: 8, marginBottom: 6 }}>
                    <a href={grnMediaURL(k)} target="_blank" rel="noreferrer" style={{ textDecoration: 'none', color: '#111827', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {k}
                    </a>
                    <button
                      type="button"
                      onClick={()=> removeSealPhoto(k)}
                      disabled={!editable}
                      title="Remove"
                      style={{ ...S.btn, padding: '6px 8px' }}
                    >
                      <Trash2 size={14}/>
                    </button>
                  </div>
                ))}
                {(!grn?.seal_photos || grn.seal_photos.length === 0) && (
                  <div style={{ ...S.small, marginTop: 4 }}>No photos yet.</div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
{/* Box D — Item-Level Checklist (Summary + dropdown) */}
<div style={S.card}>
  <div style={S.head}><ClipboardList size={16}/> Item-Level Checklist</div>
  <div style={S.body}>
    {linesLoading && <div style={S.small}>Loading lines…</div>}
    {linesErr && <div style={{ ...S.small, color: '#B91C1C' }}>{linesErr}</div>}

    {!linesLoading && !linesErr && (
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #E6E9EE' }}>
              <th style={{ textAlign: 'left',  padding: 8 }}>Received ✓</th>
              <th style={{ textAlign: 'left',  padding: 8 }}>Item (PO)</th>
              <th style={{ textAlign: 'left',  padding: 8 }}>Color</th>
              <th style={{ textAlign: 'left',  padding: 8 }}>HSN</th>
              <th style={{ textAlign: 'left',  padding: 8 }}>GST %</th>
              <th style={{ textAlign: 'right', padding: 8 }}>PO Qty</th>
              <th style={{ textAlign: 'right', padding: 8 }}>Accepted Qty</th>
              <th style={{ textAlign: 'right', padding: 8 }}>Rejected Qty</th>
              <th style={{ textAlign: 'right', padding: 8 }}>Price (Invoice)</th>
              <th style={{ textAlign: 'center', padding: 8 }}>Quality 0–10</th>
            </tr>
          </thead>

          <tbody>
            {lines.length === 0 && (
              <tr>
                <td colSpan={10} style={{ padding: 12, color: '#6B7280' }}>
                  No items found for this GRN.
                </td>
              </tr>
            )}

         {lines.map((ln) => {
          const rowIsOk = okRows.has(ln.id);
  const poName =
    ln?.po_line?.product_name ||
    ln?.po_line?.item_name ||
    ln?.po_line?.description ||
    ln?.item?.name ||
    ln?.item?.code ||
    `#${ln.po_line_id || ln.item_id || ln.id}`;

  const poSku =
    ln?.po_line?.product_sku ||
    ln?.po_line?.item_code ||
    ln?.po_line?.sku || '';

  const poQty       = Number(ln.po_qty ?? 0);
  const receivedQty = Number(ln.received_qty ?? 0);
  const acceptedQty = Number(ln.accepted_qty ?? 0);
  const rejectedQty = Math.max(0, Number((receivedQty - acceptedQty).toFixed(3)));

  // ✅ use the resolvers you defined above
  const poHSN = resolveHSN(ln);
  const poGST = resolveGST(ln);

  const displayPrice = (ln?.invoice_unit_price != null
    ? ln.invoice_unit_price
    : ln?.po_line?.unit_price);
    const colorVal =
  ln?.color ??
  ln?.invoice_color ??
  ln?.po_line?.color ??
  '';

  return (
    <React.Fragment key={ln.id}>
      {/* SUMMARY ROW */}
      <tr style={{ borderBottom: '1px solid #F3F4F6', ...(rowIsOk ? S.rowOk : null) }}>
       <td style={{ padding: 8 }}>
  <input
    type="checkbox"
    disabled={!editable}
    style={S.bigCheck}
    checked={receivedQty > 0}
     onChange={async (e) => {
   const on = e.target.checked;
   const v = on ? (poQty || 1) : 0;
   // await so we don’t race and accidentally create twice
   await saveLineField(
     ln,
     { received_qty: v, accepted_qty: v, rejected_qty: 0 },
     { openAfterCreate: on }
   );
 }}
  />
</td>

        <td
          style={{ padding: 8, maxWidth: 260, cursor: 'pointer' }}
          onClick={() => setOpen(ln.id, !isOpen(ln.id))}
          title="Click to open details"
        >
          <div style={{ ...S.small, fontWeight: 600 }}>{poName}</div>
          {poSku && <div style={S.small}>({poSku})</div>}
        </td>

        <td style={{ padding: 8 }}>
  {colorVal || <span style={S.small}>—</span>}
</td>
<td style={{ padding: 8 }}>
  {poHSN || <span style={S.small}>—</span>}
</td>
<td style={{ padding: 8 }}>
  {poGST === '' || Number.isNaN(poGST)
    ? <span style={S.small}>—</span>
    : poGST}
</td>

        <td style={{ padding: 8, textAlign: 'right' }}>{poQty || ''}</td>
        <td style={{ padding: 8, textAlign: 'right' }}>{acceptedQty.toFixed(3)}</td>
        <td style={{ padding: 8, textAlign: 'right' }}>{rejectedQty.toFixed(3)}</td>

        <td style={{ padding: 8, textAlign: 'right' }}>
          {displayPrice != null ? displayPrice : <span style={S.small}>—</span>}
        </td>

        <td style={{ padding: 8, textAlign: 'center' }}>
          <input
  ref={setFieldRef(ln.id, 'quality')}
  type="number"
  min="0"
  max="10"
  step="1"
  disabled={!editable}
  defaultValue={ln.quality_score ?? ''}
  onBlur={(e) => {
    const v = e.target.value === ''
      ? null
      : Math.max(0, Math.min(10, Number(e.target.value)));
    saveLineField(ln, { quality_score: v });
  }}
  style={{
    width: 70,
    padding: '6px 8px',
    borderRadius: 6,
    border: '1px solid #E6E9EE',
    textAlign: 'center',
  }}
/>
        </td>
      </tr>

      {/* DETAIL DROPDOWN ROW */}
      {isOpen(ln.id) && (
        <tr style={{ borderBottom: '1px solid #F3F4F6', background: '#FBFBFD' }}>
          <td colSpan={10} style={{ padding: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {/* Item match */}
              <div>
                <div style={{ ...S.small, fontWeight: 600 }}>Item (PO) — same as invoice?</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                   <input
  ref={setFieldRef(ln.id, 'match_yes')}
  type="radio"
  name={`match_${ln.id}`}
  disabled={!editable}
  checked={ln.invoice_item_name === null}
  onChange={() => saveLineField(ln, { invoice_item_name: null })}
/>
                    Yes
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <input
                      type="radio"
                      name={`match_${ln.id}`}
                      disabled={!editable}
                      checked={ln.invoice_item_name !== null}
                      onChange={() => saveLineField(ln, { invoice_item_name: '' })}
                    />
                    No
                  </label>
                </div>
                {ln.invoice_item_name !== null && (
                  <input
  ref={setFieldRef(ln.id, 'invoice_item_name')}
  disabled={!editable}
  defaultValue={ln.invoice_item_name || ''}
  placeholder="Invoice item name"
  onBlur={(e) => saveLineField(ln, {
    invoice_item_name: e.target.value || '',
  })}
  style={{ width: '100%', marginTop: 6, padding: '6px 8px', borderRadius: 6, border: '1px solid #E6E9EE' }}
/>
                )}
              </div>

              <div>
  <div style={{ ...S.small, fontWeight: 600 }}>Color (optional)</div>
  <input
    ref={setFieldRef(ln.id, 'color')}
    disabled={!editable}
    defaultValue={colorVal}
    placeholder="e.g. Red / Blue"
    onBlur={(e)=> saveLineField(ln, { color: e.target.value || null })}
    style={{ width: '100%', marginTop: 6, padding: '6px 8px', borderRadius: 6, border: '1px solid #E6E9EE' }}
  />
</div>







              {/* HSN OK */}
<div>
  <div style={{ ...S.small, fontWeight: 600 }}>HSN — correct?</div>
<label>
  <input
    ref={setFieldRef(ln.id, 'hsn_ok')}
    type="checkbox"
    disabled={!editable}
    checked={!!ln.hsn_ok}
    onChange={(e) => saveLineField(ln, { hsn_ok: e.target.checked })}
  />{' '}OK
</label>
{!ln.hsn_ok && (
  <input
    ref={setFieldRef(ln.id, 'invoice_hsn')}
    disabled={!editable}
    defaultValue={ln.invoice_hsn_code || ''}
    placeholder="Enter invoice HSN"
    onBlur={(e) => saveLineField(ln, { invoice_hsn_code: e.target.value || null })}
    style={{ width:'100%', marginTop:6, padding:'6px 8px', borderRadius:6, border:'1px solid #E6E9EE' }}
  />
)}
</div>

              {/* GST OK */}
<div>
  <div style={{ ...S.small, fontWeight: 600 }}>GST % — correct?</div>
 <label>
  <input
    ref={setFieldRef(ln.id, 'gst_ok')}
    type="checkbox"
    disabled={!editable}
    checked={!!ln.gst_ok}
    onChange={(e) => saveLineField(ln, { gst_ok: e.target.checked })}
  />{' '}OK
</label>
{!ln.gst_ok && (
  <input
    ref={setFieldRef(ln.id, 'invoice_gst')}
    type="number" min="0" max="100" step="0.01"
    disabled={!editable}
    defaultValue={ln.invoice_gst_pct ?? ''}
    placeholder="Enter invoice GST %"
    onBlur={(e) => {
      const v = e.target.value;
      const num = v === '' ? null : Math.max(0, Math.min(100, Number(v)));
      saveLineField(ln, { invoice_gst_pct: num });
    }}
    style={{ width:'100%', marginTop:6, padding:'6px 8px', borderRadius:6, border:'1px solid #E6E9EE' }}
  />
)}
</div>

              {/* Quantities */}
              <div>
                <div style={{ ...S.small, fontWeight: 600 }}>Quantities</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 6 }}>
                  <div>
                    <div style={S.small}>Received Qty</div>
                    <input
  ref={setFieldRef(ln.id, 'received')}
  type="number"
  step="0.001"
  min="0"
  disabled={!editable}
  defaultValue={receivedQty}
  onBlur={(e) => saveLineField(ln, { received_qty: Number(e.target.value || 0) })}
  style={{ width: '100%', padding: '6px 8px', borderRadius: 6, border: '1px solid #E6E9EE' }}
/>
                  </div>
                  <div>
                    <div style={S.small}>Accepted Qty</div>
                    <input
  ref={setFieldRef(ln.id, 'accepted')}
  type="number"
  step="0.001"
  min="0"
  disabled={!editable}
  defaultValue={acceptedQty}
  onBlur={(e) => saveLineField(ln, { accepted_qty: Number(e.target.value || 0) })}
  style={{ width: '100%', padding: '6px 8px', borderRadius: 6, border: '1px solid #E6E9EE' }}
/>
                  </div>
                </div>
                <div style={{ ...S.small, marginTop: 6 }}>
                  Rejected auto: {(Math.max(0, (Number(receivedQty) - Number(acceptedQty))).toFixed(3))}
                </div>
              </div>

              {/* Price */}
              <div>
                <div style={{ ...S.small, fontWeight: 600 }}>Price — correct?</div>
                <label>
  <input
    ref={setFieldRef(ln.id, 'price_ok')}
    type="checkbox"
    disabled={!editable}
    checked={!!ln.price_ok}
    onChange={(e) => saveLineField(ln, { price_ok: e.target.checked })}
  />{' '}
  OK
</label>
{!ln.price_ok && (
  <div style={{ marginTop: 6 }}>
    <div style={S.small}>Invoice Unit Price</div>
    <input
      ref={setFieldRef(ln.id, 'invoice_price')}
      type="number"
      step="0.0001"
      min="0"
      disabled={!editable}
      defaultValue={ln.invoice_unit_price ?? ''}
      placeholder="Invoice unit price"
      onBlur={(e) =>
        saveLineField(ln, {
          invoice_unit_price: e.target.value === '' ? null : Number(e.target.value),
        })
      }
      style={{ width: '100%', padding: '6px 8px', borderRadius: 6, border: '1px solid #E6E9EE' }}
    />
    <div style={{ ...S.small, marginTop: 4 }}>
      PO: {ln?.po_line?.unit_price ?? '-'}
    </div>
  </div>
)}
              </div>

              {/* Photos */}
              <div>
                <div style={{ ...S.small, fontWeight: 600 }}>Photos (optional)</div>
                <label
                  style={{ ...S.btn, padding: '6px 8px', cursor: editable ? 'pointer' : 'not-allowed', opacity: editable ? 1 : 0.6 }}
                >
                  <Upload size={14}/> Upload
                  <input
                    type="file"
                    multiple
                    accept="image/*,.pdf"
                    disabled={!editable}
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      uploadLinePhotos(ln, files);
                      e.target.value = '';
                    }}
                    style={{ display: 'none' }}
                  />
                </label>
                <div style={{ marginTop: 6, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {(Array.isArray(ln.photos) ? ln.photos : []).map((k) => (
                    <a
                      key={k}
                      href={grnMediaURL(k)}
                      target="_blank"
                      rel="noreferrer"
                      style={{ ...S.small, textDecoration: 'none' }}
                    >
                      {k.split('/').pop()}
                    </a>
                  ))}
                </div>
              </div>
     
          </div> {/* end of the grid */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12, gap: 8 }}>
            <button
  type="button"
  style={{ ...S.primary, padding: '8px 12px' }}
  onClick={() => saveLineAll(ln)}
>
  {ln._fromPo ? 'Save' : 'Update'}
</button>
          </div>
        </td>

        </tr>
      )}
    </React.Fragment>
  );
})}
          </tbody>
        </table>
      </div>
    )}
  </div>
</div>
      
    </div>      
  );
}