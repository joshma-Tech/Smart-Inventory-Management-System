// services/inventory-services/inventory-frontend/src/pages/InventoryRules.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, XCircle, Plus } from 'lucide-react';

// API helpers
import {
  listProducts,
  listVariants,
  listInventoryRules,
  createInventoryRule,
  updateInventoryRule,
  deleteInventoryRule,
  mediaURL,
} from '../api.js';

/* ---------- styles ---------- */
const PINK = '#F472B6';   // pink-400 vibe
const PURPLE = '#8B5CF6'; // violet-500 vibe
const GRADIENT = `linear-gradient(90deg, ${PINK}, ${PURPLE})`;

const S = {
  page:   { padding: 20, fontFamily: `Inter, system-ui, -apple-system, "Segoe UI", Roboto` },
  top:    { display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16 },
  title:  { fontSize:26, fontWeight:900, letterSpacing:.2 },

  // cards
  card:   { border:'1px solid #E6E9EE', borderRadius:14, background:'#fff', boxShadow:'0 8px 28px rgba(2,6,23,.08)' },
  head:   { padding:14, borderBottom:'1px solid #F3F4F6', display:'flex', alignItems:'center', gap:10 },
  body:   { padding:14 },

  // controls
  btn:       { padding:'10px 12px', borderRadius:10, border:'1px solid #E6E9EE', background:'#fff', fontWeight:700, display:'inline-flex', alignItems:'center', gap:8, cursor:'pointer', height:42, fontSize:14 },
  ctaBig:    { padding:'12px 18px', borderRadius:12, border:'none', backgroundImage:GRADIENT, color:'#fff', fontWeight:900, display:'inline-flex', alignItems:'center', gap:10, cursor:'pointer', height:48, fontSize:15, boxShadow:'0 8px 20px rgba(139,92,246,.25)' },
  primaryLg: { padding:'12px 18px', borderRadius:12, border:'none', backgroundImage:GRADIENT, color:'#fff', fontWeight:900, display:'inline-flex', alignItems:'center', gap:10, cursor:'pointer', height:48, fontSize:15, boxShadow:'0 8px 20px rgba(139,92,246,.25)' },
  danger:    { padding:'10px 14px', borderRadius:10, border:'1px solid #ef4444', background:'#fff', color:'#ef4444', fontWeight:800, cursor:'pointer', height:44, fontSize:14 },

  // inputs (larger)
  inputTallSm: { width:170, height:52, border:'1px solid #E6E9EE', borderRadius:10, padding:'0 12px', outline:'none', fontSize:14 },
  checkRow:    { display:'flex', alignItems:'center', gap:10, height:52, fontSize:14 },
  label:       { fontSize:13, color:'#374151', fontWeight:800, marginBottom:8 },
  small:       { fontSize:13, color:'#6B7280' },

  // Note (slightly wider/taller)
  textareaSm: { width:380, minHeight:120, border:'1px solid #E6E9EE', borderRadius:10, padding:12, outline:'none', resize:'vertical', fontSize:14 },

  // picker modal
  mask:{ position:'fixed', inset:0, background:'rgba(17,24,39,0.40)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000 },
  modal:{ width:'min(980px,95vw)', maxHeight:'80vh', overflow:'auto', background:'#fff', borderRadius:12, border:'1px solid #E6E9EE', boxShadow:'0 10px 30px rgba(2,6,23,.15)' },
  input:{ width:'100%', height:52, border:'1px solid #E6E9EE', borderRadius:10, padding:'0 14px', outline:'none', fontSize:14 },

  // rule grid + right-side product panel
  ruleGrid:{ display:'grid', gridTemplateColumns:'1fr 340px', gap:14, alignItems:'start' },
  side:{ borderLeft:'1px solid #F3F4F6', paddingLeft:14 },
  sideHead:{ fontSize:12, fontWeight:900, color:'#374151', marginBottom:10, letterSpacing:.2, textTransform:'uppercase' },
  thumb:{ width:'100%', aspectRatio:'4/3', objectFit:'cover', borderRadius:10, border:'1px solid #E6E9EE', background:'#F3F4F6' },
  kv:{ display:'grid', gridTemplateColumns:'110px 1fr', gap:8, fontSize:13, marginTop:12 },
  k:{ color:'#6B7280' },
  v:{ fontWeight:800, color:'#111827' },

  pill:{ display:'inline-block', padding:'4px 10px', borderRadius:999, fontSize:12, background:'#F3F4F6', color:'#374151', fontWeight:800 },

  linkBtn:{ background:'none', border:'none', color:PURPLE, fontWeight:800, cursor:'pointer', padding:0, textDecoration:'underline', fontSize:13 },
};

/* ---------- helpers ---------- */
const takeArr = (r) =>
  Array.isArray(r) ? r :
  r?.data?.rows ?? r?.data?.items ?? r?.data ??
  r?.rows ?? r?.items ?? r?.results ?? [];

const absImage = (src) => {
  if (!src || typeof src !== 'string') return '';
  if (/^https?:\/\//i.test(src)) return src;
  if (src.startsWith('/product/media/')) {
    const key = src.slice('/product/media/'.length);
    try { return mediaURL(decodeURIComponent(key)); } catch { return mediaURL(key); }
  }
  return mediaURL(src);
};

export default function InventoryRules() {
  /* ---------- product & variant selection via modals ---------- */
  const [itemOpen, setItemOpen] = useState(false);
  const [itemQ, setItemQ] = useState('');
  const [itemResults, setItemResults] = useState([]);
  const [itemLoading, setItemLoading] = useState(false);
  const searchToken = useRef(0);

  const [selectedProduct, setSelectedProduct] = useState(null);
  const [variants, setVariants] = useState([]);
  const [variantModal, setVariantModal] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState(null); // null => All variants

  const selectedVariant = useMemo(
    () => variants.find(v => String(v.id) === String(selectedVariantId)) || null,
    [variants, selectedVariantId]
  );

  /* ---------- rules for selected product ---------- */
  const [rules, setRules] = useState([]);
  const [rulesLoading, setRulesLoading] = useState(false); // retained for future loading indicators

  /* ---------- form state ---------- */
  const [ruleId, setRuleId] = useState(null);
  const [minQty, setMinQty] = useState('');
  const [maxQty, setMaxQty] = useState('');
  const [deadDays, setDeadDays] = useState('');
  const [active, setActive] = useState(true);
  const [note, setNote] = useState('');
  const [inherited, setInherited] = useState(false);

  const snapshotRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  /* ---------- tiny helpers ---------- */
  const asNumOrNull = (s) => {
    if (s === '' || s == null) return null;
    const n = Number.parseFloat(s);
    return Number.isNaN(n) ? null : n;
  };
  const asIntOrNull = (s) => {
    if (s === '' || s == null) return null;
    const n = Number.parseInt(s, 10);
    return Number.isNaN(n) ? null : n;
  };
  const takeSnapshot = () => { snapshotRef.current = { ruleId, minQty, maxQty, deadDays, active, note, selectedVariantId }; };
  const resetFormToSnapshot = () => {
    const s = snapshotRef.current; if (!s) return;
    setRuleId(s.ruleId); setMinQty(s.minQty); setMaxQty(s.maxQty);
    setDeadDays(s.deadDays); setActive(s.active); setNote(s.note);
    setSelectedVariantId(s.selectedVariantId);
    setError(''); setInfo('');
  };
  const clearForm = () => {
    setRuleId(null); setMinQty(''); setMaxQty(''); setDeadDays('');
    setActive(true); setNote(''); setInherited(false);
    setError(''); setInfo(''); snapshotRef.current = null;
  };

  const computeEffectiveRule = (variantId, ruleList) => {
    if (!selectedProduct?.id) return null;
    if (variantId != null) {
      const exact = ruleList.find(r => String(r.variant_id) === String(variantId));
      if (exact) return { ...exact, _inherited:false };
      const prodLevel = ruleList.find(r => r.variant_id == null);
      if (prodLevel) return { ...prodLevel, _inherited:true };
      return null;
    }
    const prodLevel = ruleList.find(r => r.variant_id == null);
    return prodLevel ? { ...prodLevel, _inherited:false } : null;
  };

  /* ========== Product search modal ========== */
  useEffect(() => {
    if (!itemOpen) return;
    setItemLoading(true);
    const tok = ++searchToken.current;
    const q = (itemQ || '').trim();

    const run = async () => {
      try {
        const tries = [
          q ? { q, limit: 20 } : { limit: 20 },
          q ? { search: q, limit: 20 } : null,
          q ? { keyword: q, limit: 20 } : null,
          q ? { name: q, limit: 20 } : null,
        ].filter(Boolean);
        let found = [];
        for (const params of tries) {
          try {
            const res = await listProducts(params);
            const arr = takeArr(res);
            if (arr.length) { found = arr; break; }
          } catch {/* try next */}
        }
        if (searchToken.current !== tok) return;
        setItemResults(found);
      } catch {
        if (searchToken.current !== tok) return;
        setItemResults([]);
      } finally {
        if (searchToken.current === tok) setItemLoading(false);
      }
    };
    const t = setTimeout(run, q ? 200 : 0);
    return () => clearTimeout(t);
  }, [itemQ, itemOpen]);

  async function pickProduct(p) {
    setSelectedProduct(p);
    setItemOpen(false);
    setSelectedVariantId(null); // default to product-level until user chooses
    try {
      const v = await listVariants(p.id);
      setVariants(takeArr(v));
    } catch { setVariants([]); }
    await refreshRules(p.id);
    setVariantModal(true);
  }

  /* ========== react to variant/rules changes ========== */
  useEffect(() => {
    if (!selectedProduct?.id) return;
    const eff = computeEffectiveRule(selectedVariantId, rules);
    if (eff) {
      setRuleId(eff.id);
      setMinQty(eff.min_stock_qty ?? '');
      setMaxQty(eff.max_stock_qty ?? '');
      setDeadDays(eff.dead_stock_days ?? '');
      setActive(!!eff.active);
      setNote(eff.note || '');
      setInherited(!!eff._inherited);
      takeSnapshot();
    } else {
      clearForm();
      takeSnapshot();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVariantId, rules, selectedProduct?.id]);

  async function refreshRules(productId) {
    setRulesLoading(true);
    try {
      const r = await listInventoryRules({ product_id: productId, limit: 200 });
      setRules(takeArr(r));
    } catch { setRules([]); }
    finally { setRulesLoading(false); }
  }

  /* ========== actions ========== */
  const onSave = async () => {
    if (!selectedProduct?.id) { setError('Pick a product first'); return; }
    setSaving(true); setError(''); setInfo('');
    const payload = {
      product_id: selectedProduct.id,
      variant_id: selectedVariantId ?? null,
      min_stock_qty: asNumOrNull(minQty),
      max_stock_qty: asNumOrNull(maxQty),
      dead_stock_days: asIntOrNull(deadDays),
      active,
      note: note?.trim() || null,
    };
    try {
      let res;
      if (ruleId) {
        res = await updateInventoryRule(ruleId, payload);
        setInfo('Rule updated');
      } else {
        res = await createInventoryRule(payload);
        setInfo('Rule created');
      }
      const saved = res?.row || res;
      await refreshRules(selectedProduct.id);
      setRuleId(saved?.id || null);
      takeSnapshot();
    } catch (e) {
      setError(e?.message || 'Save failed');
    } finally { setSaving(false); }
  };

  const onDelete = async () => {
    if (!ruleId) return;
    if (!window.confirm('Delete this rule?')) return;
    setDeleting(true); setError(''); setInfo('');
    try {
      await deleteInventoryRule(ruleId);
      await refreshRules(selectedProduct.id);
      clearForm();
      setInfo('Rule deleted');
    } catch (e) {
      setError(e?.message || 'Delete failed');
    } finally { setDeleting(false); }
  };

  /* ========== bits ========== */
  const VariantRow = ({ v, onSelect }) => (
    <div style={{ border:'1px solid #E6E9EE', borderRadius:10, padding:12, marginBottom:10, display:'grid', gridTemplateColumns:'72px 1fr auto', gap:12, alignItems:'center' }}>
      <div>
        {v?.image_url ? <img src={absImage(v.image_url)} alt="" style={{ width:72, height:54, objectFit:'cover', borderRadius:8 }} /> : null}
      </div>
      <div>
        <div style={{ fontWeight:800 }}>{v ? (v.colour || v.color || v.description || `Variant #${v.id}`) : 'All variants (product-level)'}</div>
        {v && v.description ? <div style={S.small}>{v.description}</div> : null}
      </div>
      <div style={{ textAlign:'right' }}>
        <button style={S.btn} onClick={onSelect}><Plus size={14}/> Select</button>
      </div>
    </div>
  );

  // derive product/variant display + image for side panel
  const prodName = selectedProduct ? (selectedProduct.name || selectedProduct.title || `#${selectedProduct.id}`) : '';
  const sku = selectedProduct ? (selectedProduct.sku || selectedProduct.shortcut_code || selectedProduct.barcode || '—') : '—';
  const prodThumb =
    absImage(
      selectedVariant?.image_url ||
      selectedProduct?.image_url ||
      selectedProduct?.thumbnail ||
      selectedProduct?.image_key ||
      ''
    );
  const variantLabel = selectedVariant
    ? (selectedVariant.colour || selectedVariant.color || selectedVariant.description || 'Variant')
    : 'All variants';

  /* ========== UI ========== */
  return (
    <div style={S.page}>
      <div style={S.top}>
        <div style={S.title}>Inventory Rules</div>
        {!selectedProduct ? (
          <button style={S.ctaBig} onClick={()=> setItemOpen(true)}>
            <Search size={18}/> Find Product
          </button>
        ) : (
          <button style={S.ctaBig} onClick={()=> setItemOpen(true)}>
            <Search size={18}/> Change Product
          </button>
        )}
      </div>

      {/* Product summary (no Variant dropdown) */}
      <div style={{ ...S.card, marginBottom:14 }}>
        <div style={S.head}>
          <strong style={{ fontSize:14 }}>Product</strong>
          <div style={{ flex:1 }} />
          {selectedProduct ? (
            <div style={S.small}>
              <b>{prodName}</b> • <b>{variantLabel}</b>{' '}
              {selectedProduct && (
                <>
                  &nbsp;•&nbsp;
                  <button className="link" style={S.linkBtn} onClick={() => setVariantModal(true)}>
                    Change variant
                  </button>
                </>
              )}
            </div>
          ) : <div style={S.small}>Pick a product to get started.</div>}
        </div>
        <div style={S.body}>
          {/* Intentionally empty; right panel handles details. */}
        </div>
      </div>

      {/* Rule card with RIGHT product panel */}
      <div style={S.card}>
        <div style={S.head}>
          {/* removed the "Rule" title per request */}
          {inherited && <span style={{ ...S.pill, marginRight:8 }}>Inherited from product</span>}
          {ruleId && <span style={{ ...S.pill, marginRight:8 }}>ID: {ruleId}</span>}
          <div style={{ flex:1 }} />
          <button
            style={{ ...S.btn, opacity: snapshotRef.current ? 1 : 0.6, pointerEvents: snapshotRef.current ? 'auto' : 'none' }}
            onClick={resetFormToSnapshot}
            title="Reset to last loaded values"
          >
            Reset
          </button>
        </div>

        <div style={S.body}>
          <div style={S.ruleGrid}>
            {/* LEFT: form */}
            <div>
              <div style={{ display:'flex', gap:14, flexWrap:'wrap', alignItems:'flex-end' }}>
                <div style={{ display:'flex', flexDirection:'column' }}>
                  <label style={S.label}>Min stock qty</label>
                  <input type="number" step="0.001" style={S.inputTallSm} value={minQty} onChange={(e)=> setMinQty(e.target.value)} placeholder="10" />
                </div>
                <div style={{ display:'flex', flexDirection:'column' }}>
                  <label style={S.label}>Max stock qty</label>
                  <input type="number" step="0.001" style={S.inputTallSm} value={maxQty} onChange={(e)=> setMaxQty(e.target.value)} placeholder="50" />
                </div>
                <div style={{ display:'flex', flexDirection:'column' }}>
                  <label style={S.label}>Dead-stock days</label>
                  <input type="number" step="1" style={S.inputTallSm} value={deadDays} onChange={(e)=> setDeadDays(e.target.value)} placeholder="90" />
                </div>
                <div style={{ ...S.checkRow, marginLeft:8 }}>
                  <input id="activeChk" type="checkbox" checked={active} onChange={(e)=> setActive(e.target.checked)} />
                  <label htmlFor="activeChk" style={{ fontWeight:800 }}>Active</label>
                </div>
              </div>

              {/* Note */}
              <div style={{ marginTop:14 }}>
                <div style={S.label}>Note</div>
                <textarea
                  style={S.textareaSm}
                  value={note}
                  onChange={(e)=> setNote(e.target.value)}
                  placeholder="Optional admin note"
                  maxLength={512}
                  rows={4}
                />
              </div>

              {/* Actions */}
              <div style={{ display:'flex', gap:10, alignItems:'center', marginTop:16, flexWrap:'wrap' }}>
                {!ruleId ? (
                  <button
                    style={S.primaryLg}
                    onClick={onSave}
                    disabled={saving || !selectedProduct}
                    title={selectedProduct ? 'Create rule' : 'Pick a product first'}
                  >
                    Save
                  </button>
                ) : (
                  <>
                    <button
                      style={S.primaryLg}
                      onClick={onSave}
                      disabled={saving || !selectedProduct}
                      title="Update rule"
                    >
                      Update
                    </button>
                    <button
                      style={S.danger}
                      onClick={onDelete}
                      disabled={deleting}
                      title="Delete rule"
                    >
                      Delete
                    </button>
                  </>
                )}

                {error && <span style={{ color:'#B91C1C', fontSize:14 }}>{error}</span>}
                {!error && info && <span style={{ color:'#059669', fontSize:14 }}>{info}</span>}
              </div>
            </div>

            {/* RIGHT: product details panel */}
            <aside style={S.side}>
              <div style={S.sideHead}>Product Details</div>
              <div>
                {prodThumb ? (
                  <img src={prodThumb} alt="" style={S.thumb} />
                ) : (
                  <div style={{ ...S.thumb, display:'grid', placeItems:'center', color:'#6B7280' }}>No image</div>
                )}
              </div>

              <div style={{ marginTop:12, fontWeight:900 }}>{prodName || '—'}</div>
              <div style={S.kv}>
                <div style={S.k}>SKU</div><div style={S.v}>{sku}</div>
                <div style={S.k}>Variant</div><div style={S.v}>{variantLabel}</div>
              </div>
            </aside>
          </div>
        </div>
      </div>

      {/* Product picker modal */}
      {itemOpen && (
        <div style={S.mask}>
          <div style={S.modal}>
            <div style={{ padding:14, borderBottom:'1px solid #F3F4F6', display:'flex', gap:10, alignItems:'center' }}>
              <Search size={16}/>
              <input
                autoFocus
                placeholder="Search product / SKU / barcode…"
                value={itemQ}
                onChange={(e)=> setItemQ(e.target.value)}
                style={S.input}
              />
              <div style={{ flex:1 }} />
              <button style={S.btn} onClick={()=> setItemOpen(false)}><XCircle size={16}/> Close</button>
            </div>

            <div style={{ maxHeight:'60vh', overflow:'auto', padding:14 }}>
              {itemLoading && <div style={{ padding:12, color:'#6B7280' }}>Loading…</div>}
              {!itemLoading && itemResults.map(p => {
                const skuP = p.sku || p.shortcut_code || p.barcode || '—';
                const thumbP = absImage(p.image_url || p.thumbnail || p.image_key);
                return (
                  <div key={p.id} style={{ border:'1px solid #E6E9EE', borderRadius:10, padding:12, marginBottom:10, display:'grid', gridTemplateColumns:'72px 1fr 160px auto', alignItems:'center', gap:12 }}>
                    <div>{thumbP ? <img src={thumbP} alt="" style={{ width:72, height:54, objectFit:'cover', borderRadius:8 }} /> : null}</div>
                    <div>
                      <div style={{ fontWeight:800 }}>{p.name || p.title || 'Untitled'}</div>
                      <div style={S.small}>SKU: {skuP}</div>
                    </div>
                    <div />
                    <div style={{ textAlign:'right' }}>
                      <button style={S.btn} onClick={()=> pickProduct(p)}><Plus size={14}/> Select</button>
                    </div>
                  </div>
                );
              })}
              {!itemLoading && itemResults.length === 0 && (
                <div style={{ padding:12, color:'#6B7280' }}>No products found.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Variant picker modal */}
      {variantModal && selectedProduct && (
        <div style={S.mask}>
          <div style={{ ...S.modal, width:'min(720px,95vw)' }}>
            <div style={{ padding:14, borderBottom:'1px solid #F3F4F6', display:'flex', alignItems:'center', gap:10 }}>
              <strong>Choose Variant</strong>
              <div style={{ flex:1 }} />
              <button style={S.btn} onClick={()=> setVariantModal(false)}><XCircle size={16}/> Close</button>
            </div>
            <div style={{ padding:14 }}>
              {/* All variants (product-level) option */}
              <VariantRow v={null} onSelect={() => { setSelectedVariantId(null); setVariantModal(false); }} />

              {(variants || []).map(v => (
                <VariantRow key={v.id} v={v} onSelect={() => { setSelectedVariantId(v.id); setVariantModal(false); }} />
              ))}

              {(variants || []).length === 0 && (
                <div style={{ color:'#6B7280' }}>No variants found for this product.</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}