// src/components/PriceEditor.jsx
import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from 'react';
import { getProduct, getUOMs, updatePricebook } from '../api';

const API_BASE = `${window.location.protocol}//${window.location.hostname}:40001/product`;

/* ---- tiny helpers for REST not in ../api ---- */
const j = async (r) => {
  const t = await r.text();
  try { return t ? JSON.parse(t) : null; } catch { return t; }
};
const getJSON = async (p) => {
  const r = await fetch(`${API_BASE}${p}`, { credentials: 'include' });
  const d = await j(r);
  if (!r.ok) throw new Error(d?.message || `${r.status}`);
  return d;
};

/* ---- math + format ---- */
const to2 = (n) => Math.round(Number(n || 0) * 100) / 100;
const pctFromFloor = (mrp, floor) => (Number(mrp) > 0 ? to2(((mrp - floor) / mrp) * 100) : '');
const floorFromPct = (mrp, pct) => to2(Number(mrp || 0) * (1 - Number(pct || 0) / 100));
const toStr = (v) => (v === '' || v == null ? '' : String(v));

/* ---- safe getter ---- */
function pickFirst(obj, keys, fallback = '—') {
  for (const k of keys) {
    const parts = k.split('.');
    let cur = obj, ok = true;
    for (const p of parts) { cur = cur?.[p]; if (cur === undefined) { ok = false; break; } }
    if (ok && cur != null && String(cur).trim() !== '') return cur;
  }
  return fallback;
}
const scopeKey = (variant_id) => (variant_id == null ? 'NULL' : String(variant_id));

const PriceEditor = forwardRef(function PriceEditor({ product }, ref) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // product + refs
  const [prod, setProd] = useState(null);
  const [variants, setVariants] = useState([]);
  const [uoms, setUoms] = useState([]);           // from /products/:id/uoms
  const [pricebook, setPricebook] = useState([]); // from /products/:id/pricebook

  // label maps for table header
  const [deptMap, setDeptMap]   = useState({});
  const [catMap, setCatMap]     = useState({});
  const [brandMap, setBrandMap] = useState({});

  // UI state
  const [openVarId, setOpenVarId] = useState(null);

  // per-variant editor state:
  // key -> { selUom, mrp, floorInr, floorPct, applyAll, lastEdited, dirty }
  const [edit, setEdit] = useState({});

  /* ==== bootstrap product + variants ==== */
  useEffect(() => {
    (async () => {
      if (!product?.id) return;
      try {
        const p = await getProduct(product.id);
        const data = p?.data ?? p ?? {};
        setProd(data);
        const raw = Array.isArray(data.variants) ? data.variants : [];
        setVariants(raw.filter(v => Number(v?.id) > 0));
      } catch { setProd(null); setVariants([]); }
    })();
  }, [product?.id]);

  /* ==== load UOMs (for chips) ==== */
  useEffect(() => {
    (async () => {
      if (!product?.id) return;
      try {
        const r = await getUOMs(product.id);
        const list = r?.data ?? r ?? [];
        setUoms(Array.isArray(list) ? list : []);
      } catch { setUoms([]); }
    })();
  }, [product?.id]);

  /* ==== load Pricebook rows ==== */
  const refreshPricebook = async () => {
    if (!product?.id) return;
    try {
      const r = await getJSON(`/products/${product.id}/pricebook`);
      const list = r?.data ?? r ?? [];
      setPricebook(Array.isArray(list) ? list : []);
    } catch { setPricebook([]); }
  };
  useEffect(() => { refreshPricebook(); }, [product?.id]); // eslint-disable-line

  /* ==== small label lookups for table ==== */
  useEffect(() => {
    (async () => {
      try {
        const [deps, cats, brs] = await Promise.all([
          getJSON('/departments').catch(() => null),
          getJSON('/categories').catch(() => null),
          getJSON('/brands').catch(() => null),
        ]);
        if (deps?.data) setDeptMap(Object.fromEntries(deps.data.map(d => [String(d.id), d.name])));
        if (cats?.data) setCatMap(Object.fromEntries(cats.data.map(d => [String(d.id), d.name])));
        if (brs?.data)  setBrandMap(Object.fromEntries(brs.data.map(d => [String(d.id), d.name])));
      } catch {}
    })();
  }, []);

  /* ==== helpers ==== */
  const rowsForTable = useMemo(
    () => (variants || []).map(v => ({ id: v.id, colour: v.colour ?? v.color ?? '—' })),
    [variants]
  );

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

  const uomsForVariant = (variant_id) => {
    // include product-level UOMs (variant_id null) and exact variant UOMs
    const set = new Set(
      (uoms || [])
        .filter(r => r.variant_id == null || r.variant_id === variant_id)
        .map(r => r.sell_uom)
    );
    return Array.from(set);
  };

  // NEW: helper to get saved MRPs for a (variant, UOM)
  const pricesForScope = (variant_id, sell_uom) =>
    (pricebook || []).filter(r => r.variant_id === variant_id && r.sell_uom === sell_uom);

  function ensureEditor(variant_id) {
    const key = scopeKey(variant_id);
    const st  = edit[key];
    if (st && st.dirty) return;

    const uList = uomsForVariant(variant_id);
    const selUom = st?.selUom || uList[0] || '';
    setEdit(prev => ({
      ...prev,
      [key]: {
        selUom,
        mrp: '',
        floorInr: '',
        floorPct: '',
        applyAll: false,
        lastEdited: null,
        dirty: false,
      },
    }));
  }

  useEffect(() => {
    if (openVarId != null) ensureEditor(openVarId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uoms, pricebook]);

  function toggleOpen(variant_id) {
    const next = openVarId === variant_id ? null : variant_id;
    if (next != null) ensureEditor(next);
    setOpenVarId(next);
    setMsg('');
  }

  function setDirty(variant_id, patch) {
    const key = scopeKey(variant_id);
    setEdit(prev => ({ ...prev, [key]: { ...(prev[key] || {}), ...patch, dirty: true } }));
  }

  async function doSave(variant_id) {
    const key = scopeKey(variant_id);
    const st  = edit[key];
    if (!st || !st.selUom) { setMsg('Select a UOM'); return; }
    if (!st.mrp) { setMsg('MRP required'); return; }

    const mrpN = Number(st.mrp);
    let floorN = st.floorInr !== '' ? Number(st.floorInr) : null;
    let pctN   = st.floorPct !== '' ? Number(st.floorPct) : null;
    if (floorN == null && pctN == null) { setMsg('Loss floor (₹ or %) required'); return; }
    if (floorN == null && pctN != null) floorN = floorFromPct(mrpN, pctN);
    if (pctN   == null && floorN != null) pctN = pctFromFloor(mrpN, floorN);
    if (floorN > mrpN) { setMsg('Loss floor cannot exceed MRP'); return; }

    // expand to many variants if "apply all" checked
    let rows = [];
    if (st.applyAll && variants.length > 1) {
      const targets = variants.filter(v =>
        uomsForVariant(v.id).includes(st.selUom)
      );
      rows = targets.map(v => ({
        variant_id: v.id,
        sell_uom: st.selUom,
        mrp_inclusive: mrpN,
        loss_floor_inclusive: to2(floorN),
        loss_floor_pct: to2(pctN),
      }));
    } else {
      rows = [{
        variant_id,
        sell_uom: st.selUom,
        mrp_inclusive: mrpN,
        loss_floor_inclusive: to2(floorN),
        loss_floor_pct: to2(pctN),
      }];
    }

    setBusy(true); setMsg('');
    try {
      await updatePricebook(product.id, { rows });
      await refreshPricebook();
      setEdit(prev => ({ ...prev, [key]: { ...(prev[key] || {}), dirty: false } }));
      setMsg('Saved.');
      setTimeout(() => setMsg(''), 1400);
    } catch (e) {
      setMsg(e?.message || 'Failed to save');
    } finally {
      setBusy(false);
    }
  }

  // expose for wizard (optional)
  useImperativeHandle(ref, () => ({
    async submit() {
      const key = scopeKey(openVarId);
      const st  = edit[key];
      if (openVarId != null && st?.dirty) await doSave(openVarId);
    },
    isValid() {
      // every (variant, uom) used must have at least one ACTIVE row
      for (const v of variants) {
        const ulist = uomsForVariant(v.id);
        for (const u of ulist) {
          const ok = (pricebook || []).some(r => r.variant_id === v.id && r.sell_uom === u && r.is_active);
          if (!ok) return false;
        }
      }
      return true;
    }
  }), [openVarId, edit, variants, uoms, pricebook]);

  /* ==== Editor row ==== */
  function EditorRow({ variant_id }) {
    const key = scopeKey(variant_id);
    const st  = edit[key] || {};

    const uList = uomsForVariant(variant_id);
    const showApplyAll = variants.length > 1;

    // NEW: list of saved MRPs for current (variant, UOM)
    const rows = st.selUom ? pricesForScope(variant_id, st.selUom) : [];

    return (
      <tr className="row-expansion">
        <td colSpan={9} onClick={(e) => e.stopPropagation()}>
          <div className="p-3 rounded border" style={{ borderColor: '#e5e7eb', background: '#fff' }}>
            <div className="grid lg:grid-cols-2 gap-4">
              {/* LEFT: UOM chips + saved MRPs */}
              <div>
                <div className="mb-2">
                  <div className="text-sm mb-1">Sell UOM</div>
                  <div className="flex flex-wrap gap-2">
                    {uList.map(u => (
                      <button
                        key={u}
                        type="button"
                        className={`px-3 py-1.5 rounded-full border text-sm ${st.selUom === u ? 'bg-red-600 text-white border-red-600' : 'bg-white'}`}
                        onClick={(e) => { e.stopPropagation(); setDirty(variant_id, { selUom: u }); }}
                      >{u}</button>
                    ))}
                    {uList.length === 0 && <span className="text-xs text-gray-500">This variant has no UOMs yet.</span>}
                  </div>
                </div>

                {/* NEW: saved MRPs list */}
                {st.selUom && (
                  <div className="mt-3 border rounded-lg bg-white max-h-[240px] overflow-auto">
                    <div className="px-3 py-2 text-sm font-medium border-b bg-gray-50">
                      MRPs for {st.selUom}
                    </div>
                    <ul className="divide-y">
                      {rows.length ? rows.map(r => (
                        <li key={r.id} className="px-3 py-2 text-sm">
                          <div className="font-medium">MRP ₹{r.mrp_inclusive}</div>
                          <div className="text-xs text-gray-600">
                            Loss floor: ₹{r.loss_floor_inclusive ?? '—'} • {r.loss_floor_pct != null ? `${r.loss_floor_pct}%` : '—'} {r.is_active ? '• Active' : '• Inactive'}
                          </div>
                        </li>
                      )) : (
                        <li className="px-3 py-4 text-xs text-gray-500">No MRPs yet</li>
                      )}
                    </ul>
                  </div>
                )}
              </div>

              {/* RIGHT: Add/Edit form (minimal) */}
              <form
                className="grid gap-3"
                onSubmit={(e) => { e.preventDefault(); doSave(variant_id); }}
              >
                <div className="text-sm text-gray-600">UOM (selected): <span className="font-medium text-gray-900">{st.selUom || '-'}</span></div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="grid gap-1">
                    <span className="text-sm">MRP (inclusive) *</span>
                    <input
                      className="um-input"
                      type="number" step="0.01" min="0"
                      value={toStr(st.mrp)}
                      onChange={(e) => {
                        const val = e.target.value;
                        const patch = { mrp: val };
                        if (st.lastEdited === 'inr' && st.floorInr !== '') {
                          patch.floorPct = val === '' ? '' : String(pctFromFloor(Number(val), Number(st.floorInr)));
                        } else if (st.lastEdited === 'pct' && st.floorPct !== '') {
                          patch.floorInr = val === '' ? '' : String(floorFromPct(Number(val), Number(st.floorPct)));
                        }
                        setDirty(variant_id, patch);
                      }}
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="grid gap-1">
                    <span className="text-sm">Loss floor (₹) *</span>
                    <input
                      className="um-input" type="number" step="0.01" min="0"
                      value={toStr(st.floorInr)}
                      onChange={(e) => {
                        const val = e.target.value;
                        const pct = (val === '' || !st.mrp) ? '' : String(pctFromFloor(Number(st.mrp), Number(val)));
                        setDirty(variant_id, { floorInr: val, floorPct: pct, lastEdited: 'inr' });
                      }}
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                    />
                  </label>
                  <label className="grid gap-1">
                    <span className="text-sm">Loss floor (%) *</span>
                    <input
                      className="um-input" type="number" step="0.01" min="0" max="100"
                      value={toStr(st.floorPct)}
                      onChange={(e) => {
                        const val = e.target.value;
                        const inr = (val === '' || !st.mrp) ? '' : String(floorFromPct(Number(st.mrp), Number(val)));
                        setDirty(variant_id, { floorPct: val, floorInr: inr, lastEdited: 'pct' });
                      }}
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                    />
                  </label>
                </div>

                {showApplyAll && (
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={!!st.applyAll}
                      onChange={(e) => setDirty(variant_id, { applyAll: !!e.target.checked })}
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                    />
                    <span>Apply to all variants (only those that have this UOM)</span>
                  </label>
                )}

                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    className="btn primary"
                    disabled={busy || !st.selUom || !st.mrp}
                    onClick={(e) => e.stopPropagation()}
                  >
                    Save
                  </button>
                  {busy && <span className="text-sm text-gray-500">Saving…</span>}
                  {msg &&  <span className="text-sm text-gray-700">{msg}</span>}
                </div>
              </form>
            </div>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <section className="prod-scope">
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="um-title mb-3">Pricebook</div>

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
              return (
                <React.Fragment key={`pv-${row.id}`}>
                  <tr
                    onClick={() => toggleOpen(row.id)}
                    style={{
                      cursor: 'pointer',
                      borderLeft: isOpen ? '3px solid #dc2626' : undefined, // red left bar when open
                      background: isOpen ? '#fef2f2' : undefined              // light red bg when open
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
                    <td>
                      <span className="text-xs">
                        {uomsForVariant(row.id).length} UOMs • {(pricebook || []).filter(r => r.variant_id === row.id && r.is_active).length} active MRPs
                      </span>
                    </td>
                  </tr>
                  {isOpen && <EditorRow variant_id={row.id} />}
                  {!isOpen ? null : <tr className="h-1" />}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>

        <div className="text-xs text-gray-600 mt-4">
          Rule: every UOM on every variant must have at least one <b>active</b> MRP before finishing this step.
        </div>
      </div>
    </section>
  );
});

export default PriceEditor;