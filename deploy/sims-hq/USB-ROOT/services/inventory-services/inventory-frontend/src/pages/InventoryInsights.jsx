// services/inventory-services/inventory-frontend/src/pages/InventoryInsights.jsx
import React, { useEffect, useRef, useState } from 'react';
import { Search, Download, XCircle, Plus } from 'lucide-react';
import {
  getToplineInsights,
  listProducts,
  listVariants,
  getProduct,
  getProductInsights,
  getStock as getMgmtStock,
  mediaURL,
  resolveInventoryRule,
} from '../api.js';
 import 'chart.js/auto';
 import { Bar as BarChartJS, Pie as PieChartJS } from 'react-chartjs-2';

/* ---------------- helpers ---------------- */
const pickArr = (r) =>
  Array.isArray(r) ? r :
  r?.rows ?? r?.data?.rows ?? r?.data ?? r?.items ?? [];

const fmt3 = (n) => Number(n ?? 0).toFixed(3);
const fmt0 = (n) => Number(n ?? 0).toFixed(0);
const num = (n) => Number(n || 0);

const safeText = (x) => {
  if (x == null) return '';
  if (typeof x === 'string' || typeof x === 'number' || typeof x === 'boolean') return String(x);
  if (Array.isArray(x)) return x.map(safeText).filter(Boolean).join(', ');
  // object
  return String(x.name ?? x.label ?? x.title ?? x.code ?? x.sku ?? '');
};

const absImage = (src) => {
  if (!src || typeof src !== 'string') return '';
  if (/^https?:\/\//i.test(src)) return src;
  if (src.startsWith('/product/media/')) {
    const key = src.slice('/product/media/'.length);
    try { return mediaURL(decodeURIComponent(key)); } catch { return mediaURL(key); }
  }
  return mediaURL(src);
};

function useDebouncedValue(value, delay = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), delay); return () => clearTimeout(t); }, [value, delay]);
  return v;
}

/* ---------- fallback: build insights from balances ---------- */
function buildInsightsFromBalances(rows) {
  // key by location_id so we don't merge different shelves with same name
  const byLoc = new Map(); // id -> { sellable, damaged, dead, label, longLabel }
  let sellable = 0, damaged = 0, dead = 0;

  for (const r of rows) {
    const id = r.location_id ?? r.shelf_id ?? r.rack_id ?? r.zone_id ?? r.floor_id ?? r.location_name ?? `x-${Math.random()}`;
    const longLabel = [r.floor_name, r.zone_name, r.rack_name, r.shelf_name]
  .filter(Boolean).join(' · ');
    const shortLabel = r.shelf_name || r.rack_name || r.zone_name || r.floor_name || r.location_name || `#${r.location_id}`;

    const cur = byLoc.get(id) || { sellable: 0, damaged: 0, dead: 0, label: shortLabel, longLabel: longLabel || shortLabel };
    cur.sellable += num(r.on_hand_nos);
    cur.damaged  += num(r?.buckets?.DAMAGED);
    cur.dead     += num(r?.buckets?.DEAD);
    byLoc.set(id, cur);

    sellable += num(r.on_hand_nos);
    damaged  += num(r?.buckets?.DAMAGED);
    dead     += num(r?.buckets?.DEAD);
  }

   const locations = Array.from(byLoc.entries()).map(([id, t]) => ({
  location_id: id,              // ← add
  locationId: id,               // keep old key too (harmless)
  location: t.label,
  longLabel: t.longLabel,
  sellable: Number(t.sellable.toFixed(3)),
  damaged:  Number(t.damaged.toFixed(3)),
  dead:     Number(t.dead.toFixed(3)),
}));

  const totalCurrent = sellable + damaged + dead;

// Turn maybe-object/array into a display string


  return {
    kpis: {
      sellable: Number(sellable.toFixed(3)),
      damaged:  Number(damaged.toFixed(3)),
      dead:     Number(dead.toFixed(3)),
      totalCurrent: Number(totalCurrent.toFixed(3)),
      netSold: 0,
      scrapped: 0,
    },
    statusMix: [
      { name:'Sellable', value: Number(sellable.toFixed(3)) },
      { name:'Damaged',  value: Number(damaged.toFixed(3)) },
      { name:'Dead',     value: Number(dead.toFixed(3)) },
    ].filter(x => x.value > 0),
    locations: locations.sort((a,b)=> (a.longLabel || a.location).localeCompare((b.longLabel || b.location), undefined, { numeric:true })),
    outflow: [],
    waterLevel: { min: 0, current: Number(sellable.toFixed(3)), max: 0, badge: 'OK' }
  };
}

// Build a nice breadcrumb label from whatever fields are present
function labelForLocationRow(r = {}) {
  const path = [
    r.floor_label || r.floor_name || r.floor,
    r.zone_label  || r.zone_name  || r.zone,
    r.rack_label  || r.rack_name  || r.rack,
    r.shelf_label || r.shelf_name || r.shelf,
  ].filter(Boolean).join(' · ');

  const fallback =
    r.longLabel || r.location || r.location_name || '';

  const id =
    r.location_id ?? r.locationId ??
    r.shelf_id ?? r.rack_id ?? r.zone_id ?? r.floor_id ?? null;

  return path || fallback || (id != null ? `#${id}` : '(unknown location)');
}

/* ---------------- styles (matches your other pages) ---------------- */
const S = {
  page: { padding: 16, fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto', color: '#111827', height: '100%', display: 'grid', gridTemplateRows: 'auto 1fr', gap: 12 },
  head: { display: 'flex', alignItems: 'center', gap: 10 },
  title: { fontSize: 20, fontWeight: 900, flex: 1 },

  grid: { display: 'grid', gridTemplateColumns: '1fr', gap: 12, overflow: 'auto' },

  card: { border: '1px solid #E6E9EE', borderRadius: 12, background: '#fff' },
  cardHead: { padding: 14, borderBottom: '1px solid #F3F4F6', display: 'flex', alignItems: 'center', gap: 10, fontSize: 16, fontWeight: 800 },
  cardBody: { padding: 14 },

  small: { fontSize: 13, color: '#6B7280' },
  badge: { display: 'inline-flex', alignItems: 'center', gap: 8, border: '1px solid #E6E9EE', background: '#fff', borderRadius: 999, padding: '6px 10px', fontWeight: 800 },

  input: { width: '100%', padding: '12px 12px', borderRadius: 10, border: '1px solid #E6E9EE', background: '#fff', fontSize: 16 },
  select: { width: '100%', padding: '12px 12px', borderRadius: 10, border: '1px solid #E6E9EE', background: '#fff', fontSize: 16 },

  btn: { padding: '10px 14px', borderRadius: 10, border: '1px solid #E6E9EE', background: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 800, height: 40 },
  btnPrimary: { padding: '12px 16px', borderRadius: 12, border: 'none', background: '#5B21B6', color: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 10, fontWeight: 900, height: 46, fontSize: 16 },
  btnSm: { padding: '8px 12px', borderRadius: 10, border: '1px solid #E6E9EE', background: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 800, height: 36 },

  // picker modal
  pickerMask: { position: 'fixed', inset: 0, background: 'rgba(17,24,39,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  modal: { width: 960, maxWidth: '95vw', maxHeight: '80vh', overflow: 'auto', background: '#fff', borderRadius: 12, border: '1px solid #E6E9EE', boxShadow: '0 10px 30px rgba(2,6,23,0.15)' },

  // table-like rows inside picker
  row: { border: '1px solid #E6E9EE', borderRadius: 10, padding: 10, marginBottom: 10, display: 'grid', gridTemplateColumns: '80px 1fr 160px 120px auto', gap: 12, alignItems: 'center' },

  hero: { display: 'grid', placeItems: 'center', minHeight: '32vh', color: '#6B7280' },

   kpiGrid: { display:'grid', gridTemplateColumns:'repeat(5, minmax(160px, 1fr))', gap:12, padding:12 },
  kpi:     { border:'1px solid #E5E7EB', borderRadius:12, padding:14, background:'#FFFFFF' },
  kpiLabel:{ fontSize:12, color:'#6B7280' },
  kpiValue:{ fontWeight:900, fontSize:18, marginTop:4 },
};

/* ---------------- main component ---------------- */
export default function InventoryInsights() {

  // Find Product → Variant → show insights
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [variantPickerOpen, setVariantPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const debounced = useDebouncedValue(query, 250);

  const [searchResults, setSearchResults] = useState([]);
  const [searchBusy, setSearchBusy] = useState(false);
  const debounceRef = useRef(0);

  const [selectedProduct, setSelectedProduct] = useState(null); // { id, name, sku, image_url }
  const [productDetail, setProductDetail] = useState(null);
  const [variants, setVariants] = useState([]);
  const [variantId, setVariantId] = useState(null);
  const [ruleInfo, setRuleInfo] = useState(null);

  
 // Damaged = red. We won't use "dead" in charts anymore.
 const COLORS = { sellable: '#6366F1', damaged: '#DC2626' };
  // Topline (all products)
  const [topline, setTopline] = useState({ loading: true, error: '', data: null });
  useEffect(() => {
    const ac = new AbortController();
    (async () => {
      try {
        setTopline(s => ({ ...s, loading: true, error: '' }));
        const data = await getToplineInsights({}, { signal: ac.signal });
        setTopline({ loading: false, error: '', data: data || {} });
      } catch (e) {
        if (ac.signal.aborted) return;
        setTopline({ loading: false, error: e?.message || 'Failed to load overview', data: null });
      }
    })();
    return () => ac.abort();
  }, []);

  /* ---------- product search (modal) ---------- */
  useEffect(() => {
    if (!productPickerOpen) return;
    setSearchBusy(true);
    const token = ++debounceRef.current;
    const run = async () => {
      try {
        const q = debounced?.trim();
        const res = await listProducts(q ? { q, limit: 20 } : { limit: 20 });
        if (debounceRef.current !== token) return;
        setSearchResults(pickArr(res));
      } catch {
        if (debounceRef.current !== token) return;
        setSearchResults([]);
      } finally {
        if (debounceRef.current === token) setSearchBusy(false);
      }
    };
    const t = setTimeout(run, debounced ? 200 : 0);
    return () => clearTimeout(t);
  }, [debounced, productPickerOpen]);

  async function chooseProduct(p) {
  setProductPickerOpen(false);

  try {
    // get full product (has reliable sku/barcode/department/category + variants)
    const full = await getProduct(`${p.id}?include=variants`);
    const data = full?.data ?? full ?? {};

    // normalize + store for header (this fixes missing SKU)
    const normalized = {
      id: data.id ?? p.id,
      name: safeText(data.name || data.product_name || p.name || p.title),
      sku: safeText(data.sku || data.code || data.shortcut_code || p.sku),
      barcode: safeText(data.barcode || data.barcode_number || data.ean || data.upc || p.barcode),
      department: safeText(data.department_name || data.department?.name),
      category: safeText(data.category_name || data.category?.name),
      image_url: absImage(data.image_url || data.thumbnail || data.image_key || p.image_url || p.thumbnail || p.image_key) || null,
    };
    setSelectedProduct(normalized);

    // details + variants for the variant picker
    const vr = Array.isArray(data.variants) ? data.variants : pickArr(await listVariants(p.id));
    setProductDetail(data);
    setVariants((vr || []).map(v => ({ ...v, image_url: absImage(v.image_url || v.image_key) })));
    setVariantId(null);
    setVariantPickerOpen(true);
  } catch {
    // fallback: still set something reasonable
    setSelectedProduct({
      id: p.id,
      name: safeText(p.name || p.title),
      sku: safeText(p.sku || p.code || p.shortcut_code),
      barcode: safeText(p.barcode || p.barcode_number || p.ean || p.upc),
      department: safeText(p.department || p.department_name || p.dept_name),
      category: safeText(p.category || p.category_name || p.cat_name),
      image_url: absImage(p.image_url || p.thumbnail || p.image_key) || null,
    });
    setVariants([]);
    setVariantPickerOpen(true);
  }
}

  /* ---------- insights for selected product/variant ---------- */
  const [insights, setInsights] = useState({ loading: false, error: '', data: null });
  useEffect(() => {
    const ac = new AbortController();
    (async () => {
      if (!selectedProduct?.id || variantId == null) { setInsights({ loading: false, error: '', data: null }); return; }
      setInsights({ loading: true, error: '', data: null });
      try {
        // try server-side insights first
        let data = await getProductInsights(selectedProduct.id, variantId || undefined, { signal: ac.signal });
        data = data?.data || data || {};

        const k = data?.kpis || {};
        const hasServerNumbers = (num(k.sellable) + num(k.damaged) + num(k.dead)) > 0 || (Array.isArray(data?.locations) && data.locations.length > 0);
        if (!hasServerNumbers) {
          try {
            const mgmt = await getMgmtStock({ product_id: selectedProduct.id, variant_id: variantId || undefined, limit: 2000 }, ac.signal);
            const rows = pickArr(mgmt);
            if (rows.length) {
              const derived = buildInsightsFromBalances(rows);
             data = {
  header: {
    product_id: selectedProduct.id,
    variant_id: variantId || null,
    locations: derived.locations.length,
    name: selectedProduct.name || '',
    sku: selectedProduct.sku || '',
    barcode: selectedProduct.barcode || null,
    department: selectedProduct.department || null,
    category: selectedProduct.category || null,
    image_url: selectedProduct.image_url || null,
  },
  ...derived,
};
            }
          } catch { /* ignore */ }
        }

        setInsights({ loading: false, error: '', data });
      } catch (e) {
        if (ac.signal.aborted) return;
        setInsights({ loading: false, error: e?.message || 'Failed to load insights', data: null });
      }
    })();
    return () => ac.abort();
  }, [selectedProduct?.id, variantId]);

  // fetch min/max/dead flags for the water-level gauge
useEffect(() => {
  if (!selectedProduct?.id || variantId == null) { setRuleInfo(null); return; }
  const ac = new AbortController();
  (async () => {
    try {
      const r = await resolveInventoryRule(
        { product_id: selectedProduct.id, variant_id: variantId },
        { signal: ac.signal }
      );
      setRuleInfo(r);
    } catch {
      setRuleInfo(null);
    }
  })();
  return () => ac.abort();
}, [selectedProduct?.id, variantId]);

  const kpis = insights.data?.kpis || { sellable: 0, damaged: 0, dead: 0, totalCurrent: 0, netSold: 0, scrapped: 0 };
  // Prefer per-product scrapped lifetime if backend provides either key
const scrappedLT = Number(
  insights.data?.kpis?.scrapped ??
  insights.data?.kpis?.scrapped_lifetime ??
  insights.data?.scrapped_lifetime ?? 0
);
  const statusMix = insights.data?.statusMix || [];
  const byLocation = insights.data?.locations || [];

  /* ---------- export PDF ---------- */
 function doExport() {
  if (!selectedProduct?.id) return;
  // Let charts/layout settle before printing
  requestAnimationFrame(() => {
    requestAnimationFrame(() => window.print());
  });
}



  /* ---------------- sub-components ---------------- */
    const ToplineCard = () => (
    <div style={S.card}>
      <div style={S.cardHead}>Overview (all products)</div>

      {topline.loading ? (
        <div style={{ ...S.cardBody, ...S.small }}>Loading…</div>
      ) : topline.error ? (
        <div style={{ ...S.cardBody, ...S.small, color: '#B91C1C' }}>{topline.error}</div>
      ) : (
        <div style={S.kpiGrid}>
          <div style={S.kpi}>
            <div style={S.kpiLabel}>SKUs in stock</div>
            <div style={S.kpiValue}>{topline.data?.total_skus_in_stock ?? 0}</div>
          </div>

          <div style={S.kpi}>
            <div style={S.kpiLabel}>Sellable qty</div>
            <div style={S.kpiValue}>{fmt3(topline.data?.sellable_qty_total)}</div>
          </div>

          <div style={S.kpi}>
            <div style={S.kpiLabel}>Damaged qty</div>
            <div style={{ ...S.kpiValue, color:'#B91C1C' }}>{fmt3(topline.data?.damaged_qty_total)}</div>
          </div>

          {/* DEAD REMOVED */}

          <div style={S.kpi}>
            <div style={S.kpiLabel}>Net sold (LT)</div>
            <div style={S.kpiValue}>{fmt3(topline.data?.net_sold_lifetime)}</div>
          </div>

          <div style={S.kpi}>
            <div style={S.kpiLabel}>Scrapped (LT)</div>
            <div style={S.kpiValue}>{fmt3(topline.data?.scrapped_lifetime)}</div>
          </div>
        </div>
      )}
    </div>
  );

  const ProductHeaderCard = () => (

    <div style={S.card}>
      <div style={S.cardHead}>
        <span>Select Product</span>
        <div style={{ flex: 1 }} />
        <button className="no-print" style={S.btn} onClick={() => setProductPickerOpen(true)}>
          <Search size={16}/> {selectedProduct ? 'Change Product' : 'Find Product'}
        </button>
         {selectedProduct && (
 <button className="no-print" style={{ ...S.btn, marginLeft: 6 }} onClick={() => setVariantPickerOpen(true)}>
   <Plus size={16}/> {variantId != null ? 'Change Variant' : 'Choose Variant'}
 </button>
 )}
 <button className="no-print" style={{ ...S.btn, marginLeft: 8 }} onClick={doExport} disabled={!selectedProduct}>

          <Download size={16}/> Export PDF
        </button>
      </div>

      {!selectedProduct ? (
        <div style={{ ...S.cardBody, ...S.hero }}>Select a product to begin.</div>
      ) : (
        <div className="two-col" style={{ ...S.cardBody, display: 'grid', gridTemplateColumns: '420px 1fr', gap: 14, alignItems: 'start' }}>
<div>
  {display.image_url ? (
    <img
      src={absImage(display.image_url)}
      alt=""
      style={{ width: 420, height: 300, objectFit: 'contain',objectPosition: 'center', borderRadius: 10, border: '1px solid #E6E9EE', background: '#fff',display: 'block' }}
      onError={(e) => { e.currentTarget.style.display = 'none'; }}
    />
  ) : (
    <div
      style={{
        width: 420,
        height: 300,
        borderRadius: 10,
        border: '1px solid #E6E9EE',
        background: '#F3F4F6',
        display: 'grid',
        placeItems: 'center',
        color: '#6B7280',
        fontWeight: 800,
      }}
    >
      No Image
    </div>
  )}
</div>
          <div>
            <div style={{ fontWeight: 900, fontSize: 28 }}>{display.name || 'Product'}</div>
<div style={{ ...S.small, marginTop: 4 }}>
  SKU: {display.sku || '—'}
  {display.barcode ? <span style={{ marginLeft: 10 }}>• Barcode: {display.barcode}</span> : null}
</div>
{(display.department || display.category) && (
  <div style={{ ...S.small, marginTop: 4 }}>
    Dept: {display.department || '—'}
    {display.category ? <> · Cat: {display.category}</> : null}
  </div>
)}
            <div style={{ marginTop: 8 }}>
            <span style={S.badge}>Locations: <b>{byLocation.length || insights.data?.header?.locations || 0}</b></span>
          </div>

            <div style={{ marginTop: 10, display: 'flex', gap: 8, alignItems: 'center' }}>
              <span style={S.small}><b>Variant:</b> {(() => {
                if (!variantId) return '—';
 const v = variants.find(x => String(x.id) === String(variantId));
 return v ? safeText(v.colour || v.color || v.description || v.name || `#${v.id}`) : `#${variantId}`;
              })()}</span>
              <button style={S.btnSm} onClick={() => setVariantPickerOpen(true)}>Choose Variant</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const hdr = insights.data?.header || {};
const currentVariant = variants.find(v => String(v.id) === String(variantId));

const display = {
  name: safeText(hdr.name ?? selectedProduct?.name),
  sku: safeText(hdr.sku ?? selectedProduct?.sku),
  barcode: safeText(hdr.barcode ?? selectedProduct?.barcode),
  department: safeText(hdr.department ?? selectedProduct?.department),
  category: safeText(hdr.category ?? selectedProduct?.category),
  // 👇 Prefer variant image, then header/product image
  image_url: currentVariant?.image_url ?? hdr.image_url ?? selectedProduct?.image_url,
};

   const KPICard = () => {
    if (!selectedProduct || variantId == null) return null;
    return (
      <div style={S.card}>
        <div style={S.cardHead}>Key Figures</div>
        <div style={S.kpiGrid}>
          <div style={S.kpi}>
            <div style={S.kpiLabel}>Sellable</div>
            <div style={S.kpiValue}>{fmt3(kpis.sellable)}</div>
          </div>

          <div style={S.kpi}>
            <div style={S.kpiLabel}>Damaged</div>
            <div style={{ ...S.kpiValue, color:'#B91C1C' }}>{fmt3(kpis.damaged)}</div>
          </div>

          {/* DEAD REMOVED */}

          <div style={S.kpi}>
            <div style={S.kpiLabel}>Total current</div>
            <div style={S.kpiValue}>{fmt3(kpis.totalCurrent)}</div>
          </div>

          <div style={S.kpi}>
            <div style={S.kpiLabel}>Net sold (LT)</div>
            <div style={S.kpiValue}>{fmt3(kpis.netSold)}</div>
          </div>

          <div style={S.kpi} title="Total qty removed from DAMAGED to date">
            <div style={S.kpiLabel}>Scrapped (LT)</div>
            <div style={S.kpiValue}>{fmt3(scrappedLT)}</div>
          </div>
        </div>
      </div>
    );
  };

// ---- drop-in replacement ----
const WaterLevelCard = () => {
  if (!selectedProduct || variantId == null) return null;

  // numbers
  const current = Number(kpis.sellable ?? ruleInfo?.qty?.normal_on_hand ?? 0);
  const damaged = Number(kpis.damaged ?? 0);
  const minRaw  = ruleInfo?.rule?.min_stock_qty ?? null;
  const maxRaw  = ruleInfo?.rule?.max_stock_qty ?? null;

  // dead-stock meta
  const deadDays  = ruleInfo?.rule?.dead_stock_days ?? null;
  const deadAge   = ruleInfo?.dead?.days_since_anchor ?? null;
  const isDead    = !!ruleInfo?.dead?.is_dead;
  const anchorISO = ruleInfo?.dead?.anchor_at ? new Date(ruleInfo.dead.anchor_at).toISOString().slice(0,10) : null;

  // colors for the gauge
  const C = {
    fill:    '#6366F1', // current (blue)
    max:     '#16A34A', // green
    min:     '#F59E0B', // yellow/amber
    damaged: '#B91C1C', // red for damaged tick
    dead:    '#EF4444', // red for dead badge/text
  };

  // scale: prefer max; else ensure all markers are visible
  const scaleMax = Math.max(
    Number(maxRaw ?? 0),
    current,
    damaged,
    Number(minRaw ?? 0) * 2,
    1
  );
  const pos = (v) =>
    `${Math.max(0, Math.min(100, (Number(v || 0) / scaleMax) * 100)).toFixed(2)}%`;

  const overMax  = !!ruleInfo?.flags?.above_max;
  const belowMin = !!ruleInfo?.flags?.below_min;

  // visuals
  const BAR_HEIGHT = 48;   // taller bar
  const TICK_W     = 6;    // thicker ticks
  const TICK_EXT   = 16;   // extend out of bar
  const MAX_WIDTH  = 'min(760px, 100%)';

  return (
    <div style={S.card}>
      <div style={S.cardHead}>Water level</div>
      <div style={{ ...S.cardBody, display: 'grid', gap: 10 }}>
        {/* chips */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={S.badge}>Min: <b>{minRaw == null ? '—' : fmt3(minRaw)}</b></span>
          <span style={S.badge}>Current: <b>{fmt3(current)}</b></span>
          <span style={S.badge}>Max: <b>{maxRaw == null ? '—' : fmt3(maxRaw)}</b></span>
          <span style={S.badge}>Damaged: <b>{fmt3(damaged)}</b></span>
          {overMax  && <span style={{ ...S.badge, borderColor:'#f59e0b', color:'#92400e' }}>Over Max</span>}
          {belowMin && <span style={{ ...S.badge, borderColor:'#f59e0b', color:'#92400e' }}>Below Min</span>}
          {isDead   && <span style={{ ...S.badge, borderColor: C.dead, color: '#991b1b' }}>Dead stock</span>}
        </div>

        {/* BAR */}
        <div style={{ display:'grid', placeItems:'start', width:'100%' }}>
          <div
            style={{
              position:'relative',
              width: MAX_WIDTH,
              height: BAR_HEIGHT,
              margin:'6px 0',
              border:'1px solid #E6E9EE',
              borderRadius: 999,
              background:'#F3F4F6',
              overflow:'visible',        // allow ticks to protrude
            }}
          >
            {/* current fill */}
            <div
              style={{
                position:'absolute', left:0, top:0, bottom:0,
                width: pos(current),
                background: C.fill,
                borderRadius:999
              }}
            />

            {/* MIN tick (yellow) */}
            {minRaw != null && (
              <div
                title={`Min ${fmt3(minRaw)}`}
                style={{
                  position:'absolute',
                  left: pos(minRaw),
                  top: -TICK_EXT,
                  bottom: -TICK_EXT,
                  width: TICK_W,
                  background: C.min,
                  transform:'translateX(-50%)'
                }}
              />
            )}

            {/* MAX tick (green) */}
            {maxRaw != null && (
              <div
                title={`Max ${fmt3(maxRaw)}`}
                style={{
                  position:'absolute',
                  left: pos(maxRaw),
                  top: -TICK_EXT,
                  bottom: -TICK_EXT,
                  width: TICK_W,
                  background: C.max,
                  transform:'translateX(-50%)'
                }}
              />
            )}

            {/* DAMAGED tick (red) */}
            {damaged > 0 && (
              <div
                title={`Damaged ${fmt3(damaged)}`}
                style={{
                  position:'absolute',
                  left: pos(damaged),
                  top: -TICK_EXT,
                  bottom: -TICK_EXT,
                  width: TICK_W,
                  background: C.damaged,
                  transform:'translateX(-50%)'
                }}
              />
            )}
          </div>
        </div>

        {/* legend */}
        <div style={{ display:'flex', gap:14, flexWrap:'wrap', fontSize:12, color:'#374151' }}>
          <span><span style={{ display:'inline-block', width:10, height:10, background:C.fill,    borderRadius:2, marginRight:6 }} /> Current qty</span>
          <span><span style={{ display:'inline-block', width:10, height:10, background:C.max,     borderRadius:2, marginRight:6 }} /> Max</span>
          <span><span style={{ display:'inline-block', width:10, height:10, background:C.min,     borderRadius:2, marginRight:6 }} /> Minimum</span>
          <span><span style={{ display:'inline-block', width:10, height:10, background:C.damaged, borderRadius:2, marginRight:6 }} /> Damage qty</span>
        </div>

        {/* Dead-stock detail line */}
        {isDead && (
          <div style={{ ...S.small, marginTop: 2, color: C.dead }}>
            Dead for <b>{Math.max(0, (deadAge ?? 0) - (deadDays ?? 0))}</b> days
            {' '}(<strong>age</strong> {deadAge ?? '—'}d · <strong>rule</strong> {deadDays ?? '—'}d
            {anchorISO ? ` · anchor ${anchorISO}` : ''})
          </div>
        )}
      </div>
    </div>
  );
};


  const ChartsCard = () => {
  if (!selectedProduct || variantId == null) return null;

  // ---------- fonts & bar sizing ----------
  const LABEL_FONT = { size: 24, weight: '900' }; // bigger & bolder
  const BAR_THICKNESS = 75;      // 2× the old 22
  const CAT_PCT = 0.9;           // wider category
  const BAR_PCT = 0.9;           // wider bar inside category

  // ---------- Pie (status mix) WITHOUT "Dead" ----------
  const pieMix = (statusMix || []).filter(s => s.name !== 'Dead');
  const pieData = {
    labels: pieMix.map(d => d.name),
    datasets: [{
      data: pieMix.map(d => Number(d.value || 0)),
      backgroundColor: pieMix.map(d =>
        d.name === 'Sellable' ? COLORS.sellable : COLORS.damaged
      ),
      borderWidth: 1,
    }],
  };
  const pieOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { font: LABEL_FONT, boxWidth: 16 } },
      tooltip: { bodyFont: LABEL_FONT, titleFont: LABEL_FONT },
    },
  };

     // ---------- Stacked Bar (by location) WITHOUT "Dead" ----------
  // Old logic: use locations as-is from backend
  const locs = Array.isArray(byLocation) ? byLocation : [];

   const barLabels  = locs.map(labelForLocationRow);
  const sellableArr = locs.map(r => Number(r.sellable || 0));
  const damagedArr  = locs.map(r => Number(r.damaged  || 0));
  
  const barData = {
    labels: barLabels,
    datasets: [
      {
        label: 'Sellable',
        data: sellableArr,
        backgroundColor: COLORS.sellable,
        stack: 'a',
        barThickness: BAR_THICKNESS,
        maxBarThickness: BAR_THICKNESS,
        categoryPercentage: CAT_PCT,
        barPercentage: BAR_PCT,
      },
      {
        label: 'Damaged',
        data: damagedArr,
        backgroundColor: COLORS.damaged,
        stack: 'a',
        barThickness: BAR_THICKNESS,
        maxBarThickness: BAR_THICKNESS,
        categoryPercentage: CAT_PCT,
        barPercentage: BAR_PCT,
      },
    ],
  };

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
     legend: { position: 'bottom', labels: { font: LABEL_FONT, boxWidth: 16 } },
      tooltip: { mode: 'index', intersect: false, bodyFont: LABEL_FONT, titleFont: LABEL_FONT },
    },
        scales: {
      x: {
        stacked: true,
        ticks: {
          maxRotation: 0,
          autoSkip: false,
          font: LABEL_FONT,
          color: '#111827',
          callback: (val, idx) => {
            const name = barLabels[idx] ?? '';
            const s = sellableArr[idx] ?? 0;
            const d = damagedArr[idx]  ?? 0;
            // multi-line x tick: full path + integer quantities
            return [name, `S: ${fmt0(s)} | D: ${fmt0(d)}`];
          },
        },
      },
      y: {
        stacked: true,
        ticks: {
          font: LABEL_FONT,
          color: '#111827',
          callback: (v) => fmt0(v), // integers on the axis too
        },
      },
    },
  };

  return (
    <div style={S.card}>
      <div style={S.cardHead}>Breakdown</div>
      <div className="two-col" style={{ ...S.cardBody, display: 'grid', gridTemplateColumns: 'minmax(320px, 420px) 1fr', gap: 16 }}>
        {/* Status mix */}
        <div style={{ border: '1px solid #F3F4F6', borderRadius: 10, padding: 10 }}>
          <div style={{ fontWeight: 800, marginBottom: 8 }}>Status mix</div>
          {pieMix.length === 0 ? (
            <div style={S.small}>No data.</div>
          ) : (
            <div style={{ width: '100%', height: 300 }}>
              <PieChartJS data={pieData} options={pieOptions} />
            </div>
          )}
        </div>

        {/* By location (stacked) */}
        <div style={{ border: '1px solid #F3F4F6', borderRadius: 10, padding: 10 }}>
          <div style={{ fontWeight: 800, marginBottom: 8 }}>By location</div>
          {locs.length === 0 ? (
            <div style={S.small}>No balances found for this item.</div>
          ) : (
            <div style={{ width: '100%', height: 420 }}>
              <BarChartJS data={barData} options={barOptions} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

  /* ---------------- pickers ---------------- */
  const ProductPicker = () => {
    if (!productPickerOpen) return null;
    return (
      <div style={S.pickerMask}>
        <div style={S.modal}>
          <div style={{ padding: 12, borderBottom: '1px solid #F3F4F6', display: 'flex', gap: 10, alignItems: 'center' }}>
            <Search size={16} />
            <input
              autoFocus
              placeholder="Search product / SKU / barcode…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={S.input}
            />
            <div style={{ flex: 1 }} />
            <button style={S.btn} onClick={() => setProductPickerOpen(false)}>
              <XCircle size={16} /> Close
            </button>
          </div>

          <div style={{ maxHeight: '60vh', overflow: 'auto', padding: 12 }}>
            {searchBusy && <div style={{ padding: 12, color: '#6B7280' }}>Loading…</div>}

            {!searchBusy && searchResults.map((p) => {
              const sku = safeText(p.sku || p.barcode || p.shortcut_code || '—');
              const thumb = absImage(p.image_url || p.thumbnail || p.image_key);
              return (
                <div key={p.id} style={S.row}>
                  <div>
                    {thumb ? (
                      <img src={thumb} alt="" style={{ width: 80, height: 60, objectFit: 'cover', borderRadius: 8 }} />
                    ) : null}
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 16 }}>{safeText(p.name || p.title || 'Untitled')}</div>
                    <div style={S.small}>SKU: {sku}</div>
                  </div>
                  <div style={{ fontSize: 14 }}>Product ID: <b>{p.id}</b></div>
                  <div />
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button style={S.btn} onClick={() => chooseProduct(p)}>
                      <Plus size={16}/> Select
                    </button>
                  </div>
                </div>
              );
            })}

            {!searchBusy && searchResults.length === 0 && (
              <div style={{ padding: 12, color: '#6B7280' }}>No products found.</div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const VariantPicker = () => {
    if (!variantPickerOpen) return null;
    return (
      <div style={S.pickerMask}>
        <div style={{ ...S.modal, width: 720 }}>
          <div style={{ padding: 12, borderBottom: '1px solid #F3F4F6', display: 'flex', alignItems: 'center', gap: 10 }}>
            <strong>Choose Variant</strong>
            <div style={{ flex: 1 }} />
            <button style={S.btn} onClick={() => setVariantPickerOpen(false)}>
              <XCircle size={16} /> Close
            </button>
          </div>

          <div style={{ padding: 12 }}>
            {(variants || []).map((v) => (
              <div key={v.id} style={{ padding: 10, border: '1px solid #EEE', borderRadius: 10, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 800 }}>{v.colour || v.color || v.description || `Variant ${v.id}`}</div>
                  {v.description ? <div style={{ fontSize: 13, color: '#6B7280' }}>{v.description}</div> : null}
                </div>
                <div style={{ minWidth: 120, textAlign: 'right' }}>
                  {v.image_url ? (
                    <img
                      src={absImage(v.image_url)}
                      alt="variant"
                      style={{ width: 90, height: 70, objectFit: 'cover', borderRadius: 8, marginBottom: 6 }}
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  ) : null}
                  <div style={{ marginTop: 6 }}>
                    <button
                      style={S.btn}
                      onClick={() => {
                        setVariantId(v.id);
                        setVariantPickerOpen(false);
                      }}
                    >
                      Select
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {(variants || []).length === 0 && (
              <div style={{ color: '#6B7280' }}>This product has no variants.</div>
            )}
          </div>
        </div>
      </div>
    );
  };

  /* ---------------- render ---------------- */
  return (
    <div style={S.page}>
      <div style={S.head}>
        <div style={S.title}>Product Insights</div>
        {selectedProduct?.id ? (
          <div style={S.small}>Product ID: <b>{selectedProduct.id}</b></div>
        ) : null}
      </div>

      <div style={S.grid} className="print-area">
        <ToplineCard />
        <ProductHeaderCard />
        {insights.loading && (
          <div style={{ ...S.card, padding: 14 }}>Loading insights…</div>
        )}
        {insights.error && (
          <div style={{ ...S.card, padding: 14, color: '#B91C1C' }}>{insights.error}</div>
        )}
        {!insights.loading && !insights.error && selectedProduct && variantId != null && (
          <>
          <WaterLevelCard />
            <KPICard />
            <ChartsCard />
          </>
        )}
      </div>

      {/* pickers */}
      <ProductPicker />
      <VariantPicker />
<style>{`
@media print {
  @page { size: A4 landscape; margin: 12mm; }
  body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .no-print { display: none !important; }

  /* Hide everything but keep layout for ancestors */
  body * { visibility: hidden; }
  .print-area, .print-area * { visibility: visible; }

  /* Ensure the print area isn’t clipped */
  .print-area { position: static !important; overflow: visible !important; }

  /* Collapse 2-col sections to 1-col so nothing is cut off */
  .two-col { grid-template-columns: 1fr !important; gap: 6mm !important; }

  /* Make charts/images fit the page width */
  img, canvas { max-width: 100% !important; height: auto !important; }

  /* Optional: avoid page breaks inside cards (add className="card" to card wrappers to use) */
  .card { break-inside: avoid; page-break-inside: avoid; }
}
`}</style>
    </div>
  );
}
