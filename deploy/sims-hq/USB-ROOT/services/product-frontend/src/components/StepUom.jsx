// src/components/StepUom.jsx
import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from 'react';
import { getProduct, getUOMs, updateUOMs } from '../api';
// for small ref lookups (view-only labels)
const API_BASE = `${window.location.protocol}//${window.location.hostname}:40001/product`;


/* ---------- helpers ---------- */
const UOM_OPTIONS = [
  { code: 'KGS', label: 'KGS (catch-weight)', type: 'kgs' },
  { code: 'MTR', label: 'MTR (length)',       type: 'mtr' },
  { code: 'DOZ', label: 'DOZ (12)',           type: 'fixed', fixed: 12 },
];

const toStr = (v) => (v === '' || v == null ? '' : String(v));
const asNum = (v) => (v === '' || v == null ? null : Number(v));
const fmt   = (n, d = 6) => (n == null ? '' : Number(n).toFixed(d).replace(/\.?0+$/, ''));

const scopeKey = (variant_id) => (variant_id == null ? 'NULL' : String(variant_id));

/* safe getter for product fields that come in different shapes */
function pickFirst(obj, keys, fallback = '—') {
  for (const k of keys) {
    const parts = k.split('.');
    let cur = obj, ok = true;
    for (const p of parts) { cur = cur?.[p]; if (cur === undefined) { ok = false; break; } }
    if (ok && cur != null && String(cur).trim() !== '') return cur;
  }
  return fallback;
}

const StepUom = forwardRef(function StepUom({ product }, ref) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg]   = useState('');

  const [prod, setProd]       = useState(null);
  const [variants, setVars]   = useState([]);
  const [uoms, setUoms]       = useState([]);

  const [openVarId, setOpen]  = useState(null); // which variant row is open
  // edit map: key -> { defaultPCS, items: [{code,type,pcsPer,avgPieceKg}], hadExisting, dirty }
  const [edit, setEdit]       = useState({});

  // id -> name maps (for category/brand/department labels)
const [deptMap, setDeptMap]   = useState({});
const [catMap, setCatMap]     = useState({});
const [brandMap, setBrandMap] = useState({});


useEffect(() => {
  (async () => {
    try {
      const [deps, cats, brs] = await Promise.all([
        fetch(`${API_BASE}/departments`, { credentials: 'include' }).then(r => r.json()).catch(() => null),
        fetch(`${API_BASE}/categories`,  { credentials: 'include' }).then(r => r.json()).catch(() => null),
        fetch(`${API_BASE}/brands`,      { credentials: 'include' }).then(r => r.json()).catch(() => null),
      ]);
      if (deps?.data) setDeptMap(Object.fromEntries(deps.data.map(d => [String(d.id), d.name])));
      if (cats?.data) setCatMap(Object.fromEntries(cats.data.map(d => [String(d.id), d.name])));
      if (brs?.data)  setBrandMap(Object.fromEntries(brs.data.map(d => [String(d.id), d.name])));
    } catch {}
  })();
}, []);

  /* ===== load product + variants ===== */
  useEffect(() => {
    (async () => {
      if (!product?.id) return;
      try {
        const p = await getProduct(product.id);
        const data = p?.data ?? p ?? {};
        setProd(data);

        const raw = Array.isArray(data.variants) ? data.variants : [];
        // show only real variants (hide product-level row)
        setVars(raw.filter(v => Number(v?.id) > 0));
      } catch {
        setProd(null);
        setVars([]);
      }
    })();
  }, [product?.id]);

  /* ===== load UOMs ===== */
  useEffect(() => {
    (async () => {
      if (!product?.id) return;
      try {
        const r = await getUOMs(product.id);
        const list = r?.data ?? r ?? [];
        setUoms(Array.isArray(list) ? list : []);
      } catch {
        setUoms([]);
      }
    })();
  }, [product?.id]);

  /* helpers */
  const rowsForTable = useMemo(
    () => (variants || []).map(v => ({ id: v.id, colour: v.colour ?? v.color ?? '—' })),
    [variants]
  );

  const existingForScope = (variant_id, list = null) => {
    const src = Array.isArray(list) ? list : (uoms || []);
    return src.filter(r => r.variant_id === variant_id);
  };

  function seedEditorFromExisting(variant_id, list = null) {
    const key = scopeKey(variant_id);
    const existing = existingForScope(variant_id, list);
    const hasNOS = existing.some(r => r.sell_uom === 'NOS' || r.sell_uom === 'PCS');
    const items = existing
      .filter(r => r.sell_uom !== 'NOS' && r.sell_uom !== 'PCS')
      .map(r => {
      if (r.sell_uom === 'KGS')   return { code: 'KGS', type: 'kgs',  avgPieceKg: r.avg_piece_weight ?? '', pcsPer: r.to_base_factor ?? '' };
if (r.sell_uom === 'MTR')   return { code: 'MTR', type: 'mtr',  lenPerPiece: (r.to_base_factor ? (1/Number(r.to_base_factor)) : ''), pcsPer: r.to_base_factor ?? '' };
if (r.sell_uom === 'DOZ' || r.sell_uom === 'DOZEN')
  return { code: 'DOZ', type: 'fixed', pcsPer: r.to_base_factor ?? 12 };
// legacy units like PACK/CASE/HALF-DOZEN -> show as read-only if you want; or drop:
return { code: r.sell_uom, type: 'legacy', pcsPer: r.to_base_factor ?? '' };
      });

    setEdit(e => ({ ...e, [key]: { defaultNOS: hasNOS, items, hadExisting: existing.length > 0, dirty: false } }));
  }

  function ensureEditor(variant_id) {
    const key = scopeKey(variant_id);
    const st  = edit[key];
    // seed once, or resync from server if not dirty
    if (!st || !st.dirty) seedEditorFromExisting(variant_id);
  }

  // if UOMs finish loading AFTER a row was opened, re-seed (fixes the “first-open shows only PACK/PCS” glitch)
  useEffect(() => {
    if (openVarId != null) ensureEditor(openVarId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uoms]);

  function toggleOpen(variant_id) {
    const next = openVarId === variant_id ? null : variant_id;
    if (next != null) ensureEditor(next);
    setOpen(next);
    setMsg('');
  }

  /* editor ops */
  function setDirty(variant_id, patch) {
    const key = scopeKey(variant_id);
    setEdit(prev => ({ ...prev, [key]: { ...prev[key], ...patch, dirty: true } }));
  }
  function addItem(variant_id, code) {
    const key = scopeKey(variant_id);
    const cur = edit[key] || { items: [] };
    if (cur.items.some(it => it.code === code)) return;

    const opt  = UOM_OPTIONS.find(o => o.code === code);
   let item = { code, type: 'fixed', pcsPer: '' };
if (opt?.type === 'kgs') item = { code, type: 'kgs', avgPieceKg: '', pcsPer: '' };
if (opt?.type === 'mtr') item = { code, type: 'mtr', lenPerPiece: '', pcsPer: '' };
if (opt?.type === 'fixed') item = { code, type: 'fixed', pcsPer: opt.fixed };

    setDirty(variant_id, { items: [...(cur.items || []), item] });
  }
  function removeItem(variant_id, code) {
    const key = scopeKey(variant_id);
    const cur = edit[key] || { items: [] };
    setDirty(variant_id, { items: (cur.items || []).filter(it => it.code !== code) });
  }
  function updateItem(variant_id, code, patch) {
    const key = scopeKey(variant_id);
    const cur = edit[key] || { items: [] };
    setDirty(variant_id, { items: (cur.items || []).map(it => (it.code === code ? { ...it, ...patch } : it)) });
  }

  /* save one scope */
  async function saveScope(variant_id) {
    const key = scopeKey(variant_id);
    const state = edit[key];
    if (!state) return;

    const rowsOut = [];
rowsOut.push({ variant_id, sell_uom: 'NOS', to_base_factor: 1, catch_weight: false, avg_piece_weight: null });
    for (const it of state.items) {
      if (it.code === 'KGS') {
  const avg = asNum(it.avgPieceKg);
  const factor = avg && avg > 0 ? 1 / avg : null; // pcs per kg
  rowsOut.push({ variant_id, sell_uom: 'KGS', to_base_factor: factor, catch_weight: true, avg_piece_weight: avg ?? null });
} else if (it.code === 'MTR') {
  const m = asNum(it.lenPerPiece);
  const factor = m && m > 0 ? 1 / m : null;        // pcs per meter
  rowsOut.push({ variant_id, sell_uom: 'MTR', to_base_factor: factor, catch_weight: false, avg_piece_weight: null });
} else if (it.code === 'DOZ') {
  const pcs = asNum(it.pcsPer) ?? 12;
  rowsOut.push({ variant_id, sell_uom: 'DOZ', to_base_factor: pcs, catch_weight: false, avg_piece_weight: null });
}
// ignore anything 'legacy'
    }

    setBusy(true); setMsg('');
    try {
      await updateUOMs(product.id, { rows: rowsOut, replace_scope: variant_id });
      // refresh from server, then close
      const resp   = await getUOMs(product.id);
      const latest = resp?.data ?? resp ?? [];
      setUoms(Array.isArray(latest) ? latest : []);
      seedEditorFromExisting(variant_id, latest); // sync editor snapshot (not dirty)

      setOpen(null);                 // close form after save
      setMsg('Saved.');
    } catch (e) {
      setMsg(e?.message || 'Failed to save UOMs');
      throw e;
    } finally {
      setBusy(false);
    }
  }

  useImperativeHandle(ref, () => ({
    async submit() {
      const key = scopeKey(openVarId);
      const st  = edit[key];
      if (openVarId != null && st?.dirty) await saveScope(openVarId);
    }
  }), [openVarId, edit, product?.id]);

  /* product columns (view-only) */
  const productCols = useMemo(() => {
  const p = prod || {};
  const name    = pickFirst(p, ['name','product_name','title'], '—');
  const barcode = pickFirst(p, ['barcode','product_barcode'], '—');

  const catName   = pickFirst(p, ['category.name','category_name'], null)
                 || (p.category_id    != null ? catMap[String(p.category_id)]       : null);
  const brandName = pickFirst(p, ['brand.name','brand_name'], null)
                 || (p.brand_id       != null ? brandMap[String(p.brand_id)]        : null);
  const deptName  = pickFirst(p, ['department.name','department_name'], null)
                 || (p.department_id  != null ? deptMap[String(p.department_id)]    : null);

  const hsn = pickFirst(p, ['hsn_code'], '—');
  return { name, barcode, cat: catName || '—', brand: brandName || '—', dept: deptName || '—', hsn };
}, [prod, catMap, brandMap, deptMap]);

  /* pills: show staged values for the open row (so UI is instant), else server values */
  function UsedUomsPills({ variant_id }) {
    const key = scopeKey(variant_id);
    const st  = edit[key];
    const serverList = existingForScope(variant_id).map(r => r.sell_uom === 'PCS' ? 'NOS' : r.sell_uom);
    const stagedList = st ? [ 'NOS', ...(st.items || []).map(i => i.code) ] : null;
    const list = (openVarId === variant_id && st) ? stagedList : serverList;

    if (!list || list.length === 0) return <span className="text-xs text-gray-500">—</span>;
    return (
      <div className="flex flex-wrap gap-1">
        {list.map(u => <span key={u} className="px-2 py-0.5 rounded-full border text-xs">{u}</span>)}
      </div>
    );
  }

  function EditorRow({ variant_id }) {
    const key = scopeKey(variant_id);
    const st  = edit[key];
    if (!st) return null;

    const usedCodes = new Set(st.items.map(i => i.code));
    usedCodes.add('NOS'); // NOS is implicit base
    const addable = UOM_OPTIONS.filter(o => !usedCodes.has(o.code));
    const label   = st.hadExisting ? 'Update' : 'Save';

    const delBtnStyle = {
      background: 'transparent',
      border: '1px solid rgba(220,38,38,0.25)',
      color: '#dc2626', padding: '8px 12px', borderRadius: '10px'
    };

    return (
      <tr className="row-expansion">
        <td colSpan={9}>
          <div className="p-3 rounded border" style={{ borderColor: '#ef4444', background: '#fff7f7' }}>
            {/* default PCS */}
          <div className="mb-3 text-sm">Base unit: <b>NOS</b> (always 1 piece).</div>

            {/* add UOM */}
            <div className="flex items-center gap-2 mb-2">
              <span className="text-sm">Add other UOM:</span>
              <select
  className="um-input"
  value=""
  onMouseDown={(e) => e.stopPropagation()}
  onClick={(e) => e.stopPropagation()}
  onKeyDown={(e) => e.stopPropagation()}
  onChange={(e) => {
    const code = e.target.value;
    if (!code) return;
    addItem(variant_id, code);
  }}
>
  <option value="">Select…</option>
  {addable.map(o => <option key={o.code} value={o.code}>{o.label}</option>)}
</select>
            </div>

            {/* items */}
            <div className="space-y-2">
              {st.items.map(it => (
                <div key={it.code} className="grid md:grid-cols-3 gap-2 items-end">
                  <div className="text-sm">
                    <b>{it.code}</b>
                    <div className="text-xs text-gray-600">
                      {it.type === 'kgs'   && 'Catch-weight (enter avg weight per piece)'}
                    {it.type === 'mtr'   && 'Length per piece (meters)'}
{it.type === 'fixed' && 'Pieces per unit (usually 12)'}
                    </div>
                  </div>

                  {it.type === 'kgs' && (
  <div className="um-field">
    <label className="um-label">Weight per piece (kg)</label>
    <input
  className="um-input"
  type="number"
  min="0"
  step="0.001"
  value={toStr(it.avgPieceKg)}
  onMouseDown={(e) => e.stopPropagation()}
  onClick={(e) => e.stopPropagation()}
  onKeyDown={(e) => e.stopPropagation()}
  onChange={(e) => {
    const avg = e.target.value;
    const factor = asNum(avg) > 0 ? (1 / Number(avg)) : '';
    updateItem(variant_id, it.code, { avgPieceKg: avg, pcsPer: factor });
  }}
/>
  </div>
)}

                 {it.type === 'mtr' && (
  <div className="um-field">
    <label className="um-label">Meters per piece (m)</label>
    <input
      className="um-input"
      type="number" min="0" step="0.001"
      value={toStr(it.lenPerPiece)}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onChange={(e) => {
        const m = asNum(e.target.value);
        const factor = m && m > 0 ? (1 / m) : '';
        updateItem(variant_id, it.code, { lenPerPiece: e.target.value, pcsPer: factor });
      }}
    />
  </div>
)}

{it.type === 'fixed' && (
  <div className="um-field">
    <label className="um-label">{it.code === 'DOZ' ? 'Pieces per 1 DOZ' : `Pieces per 1 ${it.code}`}</label>
    <input
      className="um-input"
      type="number" min="1" step="1"
      value={toStr(it.pcsPer)}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onChange={(e) => updateItem(variant_id, it.code, { pcsPer: e.target.value })}
    />
  </div>
)}

                  <div className="flex md:justify-end">
                  <button
  type="button"
  aria-label={`Delete ${it.code}`}
  title="Delete"
  style={{
    background: 'transparent',
    border: 'none',
    color: '#dc2626',
    padding: '6px',
    borderRadius: '8px',
    lineHeight: 0,
    cursor: 'pointer'
  }}
  onMouseDown={(e) => e.stopPropagation()}
  onClick={(e) => { e.stopPropagation(); removeItem(variant_id, it.code); }}
>
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {/* lid */}
    <path d="M3 6h18" />
    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    {/* bin */}
    <path d="M19 6v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    {/* lines */}
    <path d="M10 11v6" />
    <path d="M14 11v6" />
  </svg>
</button>
                   </div>
                </div>
              ))}
              {st.items.length === 0 && <div className="text-xs text-gray-500">No additional UOMs staged yet.</div>}
            </div>

            {/* actions */}
            <div className="mt-3 flex items-center gap-3">
              <button type="button" className="btn primary" onClick={() => saveScope(variant_id)} disabled={busy}>{label}</button>
              {busy && <span className="text-sm text-gray-500">Saving…</span>}
              {msg &&  <span className="text-sm text-gray-700">{msg}</span>}
            </div>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <section className="prod-scope">
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="um-title mb-3">Units of Measure</div>

        <table className="w-full">
          <thead>
            <tr>
              <th>Product barcode</th>
              <th>Product name</th>
              <th>Category</th>
              <th>Brand</th>
              <th>Department</th>
              <th>HSN</th>
              <th>Variant ID</th>
              <th>Colour</th>
              <th>UOM</th>
            </tr>
          </thead>
          <tbody>
            {rowsForTable.map(row => {
              const isOpen = openVarId === row.id;
              const used = existingForScope(row.id);
              return (
                <React.Fragment key={`scope-${row.id}`}>
                  <tr
                    onClick={() => toggleOpen(row.id)}
                    style={{
                      cursor: 'pointer',
                      borderLeft: isOpen ? '3px solid #dc2626' : undefined,
                      background: isOpen ? '#fff7f7' : undefined
                    }}
                  >
                    <td>{productCols.barcode}</td>
                    <td>{productCols.name}</td>
                    <td>{productCols.cat}</td>
                    <td>{productCols.brand}</td>
                    <td>{productCols.dept}</td>
                    <td>{productCols.hsn}</td>
                    <td>{row.id}</td>
                    <td>{row.colour}</td>
                    <td><UsedUomsPills variant_id={row.id} /></td>
                  </tr>
                  {isOpen && <EditorRow variant_id={row.id} />}
                  {!isOpen && used.length === 0 ? null : <tr className="h-1" />}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>

        <div className="text-xs text-gray-600 mt-4">
          Tip: saving a row replaces only that scope (the selected variant). Other variants stay untouched.
        </div>
      </div>
    </section>
  );
});

export default StepUom;