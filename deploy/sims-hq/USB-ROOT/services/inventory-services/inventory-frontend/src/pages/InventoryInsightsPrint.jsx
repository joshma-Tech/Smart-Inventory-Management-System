// services/inventory-services/inventory-frontend/src/pages/InventoryInsightsPrint.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import dayjs from 'dayjs';
import 'chart.js/auto';
import { Bar as BarChartJS, Pie as PieChartJS } from 'react-chartjs-2';

import {
  getProduct,
  listVariants,
  getProductInsights,
  getStock as getMgmtStock,
  resolveInventoryRule,
  mediaURL,
} from '../api.js';

/* ---------------- helpers ---------------- */
const pickArr = (r) =>
  Array.isArray(r) ? r :
  r?.rows ?? r?.data?.rows ?? r?.data ?? r?.items ?? [];

const fmt3 = (n) => Number(n ?? 0).toFixed(3);
const fmt0 = (n) => Number(n ?? 0).toFixed(0);
const num  = (n) => Number(n || 0);

const safeText = (x) => {
  if (x == null) return '';
  if (typeof x === 'string' || typeof x === 'number' || typeof x === 'boolean') return String(x);
  if (Array.isArray(x)) return x.map(safeText).filter(Boolean).join(', ');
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

/* ---------- fallback: derive insights from management balances ---------- */
function buildInsightsFromBalances(rows) {
  const byLoc = new Map(); // id -> { sellable, damaged, dead, label, longLabel }
  let sellable = 0, damaged = 0, dead = 0;

  for (const r of rows) {
    const id = r.location_id ?? r.shelf_id ?? r.rack_id ?? r.zone_id ?? r.floor_id ?? r.location_name ?? `x-${Math.random()}`;
    const longLabel = [r.floor_name, r.zone_name, r.rack_name, r.shelf_name].filter(Boolean).join(' · ');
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
    location_id: id,
    locationId: id,
    location: t.label,
    longLabel: t.longLabel,
    sellable: Number(t.sellable.toFixed(3)),
    damaged:  Number(t.damaged.toFixed(3)),
    dead:     Number(t.dead.toFixed(3)),
  })).sort((a,b) =>
    (a.longLabel || a.location).localeCompare((b.longLabel || b.location), undefined, { numeric: true })
  );

  const totalCurrent = sellable + damaged + dead;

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
    locations,
    outflow: [],
    waterLevel: { min: 0, current: Number(sellable.toFixed(3)), max: 0, badge: 'OK' }
  };
}

/* ---------------- styles (print friendly) ---------------- */
const S = {
  page: { padding: 18, fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto', color: '#111827' },
  small: { fontSize: 13, color: '#6B7280' },
  h1: { fontSize: 22, fontWeight: 900, margin: '0 0 4px 0' },
  grid: { display: 'grid', gap: 12 },
  card: {
    border: '1px solid #E6E9EE', borderRadius: 12, background: '#fff',
    pageBreakInside: 'avoid', breakInside: 'avoid', padding: 14,
  },
  kpiWrap: { display:'grid', gridTemplateColumns:'repeat(5, minmax(140px,1fr))', gap: 10 },
  kpi: { border:'1px solid #E5E7EB', borderRadius:12, padding:12, background:'#FFFFFF' },
  kpiLabel: { fontSize:12, color:'#6B7280' },
  kpiValue: { fontWeight:900, fontSize:18, marginTop:4 },

  headGrid: { display:'grid', gridTemplateColumns: '360px 1fr', gap: 14, alignItems: 'start' },
  badge: { display:'inline-flex', alignItems:'center', gap:8, border:'1px solid #E6E9EE', borderRadius:999, padding:'6px 10px', fontWeight:800, background:'#fff' },

  table: { width:'100%', borderCollapse:'collapse', fontSize:13 },
  th: { textAlign:'left', padding:'8px 8px', borderBottom:'1px solid #E5E7EB', background:'#F9FAFB' },
  td: { padding:'8px 8px', borderBottom:'1px solid #F3F4F6' },

  chartBox: { width:'100%', height: 360 },
  chartRow: { display:'grid', gridTemplateColumns:'minmax(300px, 420px) 1fr', gap: 16 },
};

/* ---------------- main print component ---------------- */
export default function InventoryInsightsPrint() {
  // Read query params
  const qs = new URLSearchParams(window.location.search);
  const productId = qs.get('product_id');
  const variantParam = qs.get('variant_id'); // can be 'null' (string) or a number-like string
  const queryVariantId = variantParam === 'null' ? null : (variantParam ?? null);

  const [product, setProduct] = useState(null);
  const [variants, setVariants] = useState([]);
  const [variantId, setVariantId] = useState(queryVariantId);
  const [insights, setInsights] = useState({ loading: true, error: '', data: null });
  const [ruleInfo, setRuleInfo] = useState(null);

  const [ready, setReady] = useState(false); // toggles #print-ready marker
  const pieRef = useRef(null);
  const barRef = useRef(null);

  // Load product (with variants)
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const full = await getProduct(`${productId}?include=variants`);
        const data = full?.data ?? full ?? {};
        if (!alive) return;

        const normalized = {
          id: data.id ?? productId,
          name: safeText(data.name || data.product_name),
          sku: safeText(data.sku || data.code || data.shortcut_code),
          barcode: safeText(data.barcode || data.barcode_number || data.ean || data.upc),
          department: safeText(data.department_name || data.department?.name),
          category: safeText(data.category_name || data.category?.name),
          image_url: absImage(data.image_url || data.thumbnail || data.image_key) || null,
        };
        setProduct(normalized);

        const vr = Array.isArray(data.variants) ? data.variants : pickArr(await listVariants(productId));
        const m = (vr || []).map(v => ({ ...v, image_url: absImage(v.image_url || v.image_key) }));
        setVariants(m);

        // If variantId was not provided, don't auto-pick—print page expects caller to decide.
      } catch (e) {
        setProduct({ id: productId, name: `#${productId}`, image_url: null });
        setVariants([]);
      }
    })();
    return () => { alive = false; };
  }, [productId]);

  // Load insights (with fallback to balances)
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!productId || variantId === undefined) return;
      setInsights({ loading: true, error: '', data: null });
      try {
        let data = await getProductInsights(productId, variantId ?? undefined);
        data = data?.data || data || {};

        const k = data?.kpis || {};
        const hasServerNumbers =
          (num(k.sellable) + num(k.damaged) + num(k.dead)) > 0 ||
          (Array.isArray(data?.locations) && data.locations.length > 0);

        if (!hasServerNumbers) {
          try {
            const mgmt = await getMgmtStock({ product_id: productId, variant_id: variantId ?? undefined, limit: 2000 });
            const rows = pickArr(mgmt);
            if (rows.length) {
              const derived = buildInsightsFromBalances(rows);
              data = {
                header: {
                  product_id: productId,
                  variant_id: variantId ?? null,
                  locations: derived.locations.length,
                  name: product?.name || '',
                  sku: product?.sku || '',
                  barcode: product?.barcode || null,
                  department: product?.department || null,
                  category: product?.category || null,
                  image_url: product?.image_url || null,
                },
                ...derived,
              };
            }
          } catch { /* ignore */ }
        }

        if (alive) setInsights({ loading: false, error: '', data });
      } catch (e) {
        if (!alive) return;
        setInsights({ loading: false, error: e?.message || 'Failed to load insights', data: null });
      }
    })();
    return () => { alive = false; };
  }, [productId, variantId, product?.name]); // product name used for fallback header

  // Load rule info for water-level/dead-stock badges
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!productId || variantId === undefined) return;
      try {
        const r = await resolveInventoryRule(
          { product_id: productId, variant_id: variantId },
        );
        if (alive) setRuleInfo(r);
      } catch {
        if (alive) setRuleInfo(null);
      }
    })();
    return () => { alive = false; };
  }, [productId, variantId]);

  const kpis = insights.data?.kpis || { sellable: 0, damaged: 0, dead: 0, totalCurrent: 0, netSold: 0, scrapped: 0 };
  const byLocation = insights.data?.locations || [];

  // ── Charts (match live page: no "Dead" in visuals) ─────────────────────
  const COLORS = { sellable: '#6366F1', damaged: '#DC2626' };
  const pieMix = useMemo(
    () => (insights.data?.statusMix || []).filter(s => s.name !== 'Dead'),
    [insights.data]
  );
  const pieData = useMemo(() => ({
    labels: pieMix.map(d => d.name),
    datasets: [{
      data: pieMix.map(d => Number(d.value || 0)),
      backgroundColor: pieMix.map(d => d.name === 'Sellable' ? COLORS.sellable : COLORS.damaged),
      borderWidth: 1,
    }],
  }), [pieMix]);

  const pieOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { font: { size: 18, weight: '900' }, boxWidth: 16 } },
      tooltip: { bodyFont: { size: 18, weight: '900' }, titleFont: { size: 18, weight: '900' } },
    },
    animation: {
      onComplete: () => markChartReady(),
    },
  }), []); // eslint-disable-line

  const barLabels  = useMemo(() => byLocation.map(labelForLocationRow), [byLocation]);
  const sellableArr = useMemo(() => byLocation.map(r => Number(r.sellable || 0)), [byLocation]);
  const damagedArr  = useMemo(() => byLocation.map(r => Number(r.damaged  || 0)), [byLocation]);

  const barData = useMemo(() => ({
    labels: barLabels,
    datasets: [
      {
        label: 'Sellable',
        data: sellableArr,
        backgroundColor: COLORS.sellable,
        stack: 'a',
        barThickness: 70,
        maxBarThickness: 70,
        categoryPercentage: 0.9,
        barPercentage: 0.9,
      },
      {
        label: 'Damaged',
        data: damagedArr,
        backgroundColor: COLORS.damaged,
        stack: 'a',
        barThickness: 70,
        maxBarThickness: 70,
        categoryPercentage: 0.9,
        barPercentage: 0.9,
      },
    ],
  }), [barLabels, sellableArr, damagedArr]);

  const barOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { font: { size: 18, weight: '900' }, boxWidth: 16 } },
      tooltip: { mode: 'index', intersect: false, bodyFont: { size: 18, weight: '900' }, titleFont: { size: 18, weight: '900' } },
    },
    scales: {
      x: {
        stacked: true,
        ticks: {
          maxRotation: 0,
          autoSkip: false,
          font: { size: 18, weight: '900' },
          color: '#111827',
          callback: (val, idx) => {
            const name = barLabels[idx] ?? '';
            const s = sellableArr[idx] ?? 0;
            const d = damagedArr[idx]  ?? 0;
            return [name, `S: ${fmt0(s)} | D: ${fmt0(d)}`];
          },
        },
      },
      y: {
        stacked: true,
        ticks: {
          font: { size: 18, weight: '900' },
          color: '#111827',
          callback: (v) => fmt0(v),
        },
      },
    },
    animation: {
      onComplete: () => markChartReady(),
    },
  }), [barLabels, sellableArr, damagedArr]); // eslint-disable-line

  // Mark page ready for PDF once charts have drawn
  const [chartPaints, setChartPaints] = useState(0);
  const markChartReady = () => setChartPaints((n) => Math.min(2, n + 1));

  useEffect(() => {
    if (insights.loading || insights.error || !insights.data) return;
    // Give a small grace period for charts to mount
    const t = setTimeout(() => {
      if (chartPaints >= 2 || pieMix.length === 0 || barLabels.length === 0) {
        setReady(true); // even if one chart is empty, we can proceed
      }
    }, 400);
    return () => clearTimeout(t);
  }, [insights.loading, insights.error, insights.data, chartPaints, pieMix.length, barLabels.length]);

  // Water-level numbers
  const currentQty = Number(kpis.sellable ?? ruleInfo?.qty?.normal_on_hand ?? 0);
  const damagedQty = Number(kpis.damaged ?? 0);
  const minRaw  = ruleInfo?.rule?.min_stock_qty ?? null;
  const maxRaw  = ruleInfo?.rule?.max_stock_qty ?? null;

  const deadDays  = ruleInfo?.rule?.dead_stock_days ?? null;
  const deadAge   = ruleInfo?.dead?.days_since_anchor ?? null;
  const isDead    = !!ruleInfo?.dead?.is_dead;
  const anchorISO = ruleInfo?.dead?.anchor_at ? new Date(ruleInfo.dead.anchor_at).toISOString().slice(0,10) : null;

  const overMax  = !!ruleInfo?.flags?.above_max;
  const belowMin = !!ruleInfo?.flags?.below_min;

  const scaleMax = Math.max(
    Number(maxRaw ?? 0),
    currentQty,
    damagedQty,
    Number(minRaw ?? 0) * 2,
    1
  );
  const pos = (v) =>
    `${Math.max(0, Math.min(100, (Number(v || 0) / scaleMax) * 100)).toFixed(2)}%`;

  const currentVariant = useMemo(() => {
    if (variantId == null) return null;
    return variants.find(v => String(v.id) === String(variantId));
  }, [variants, variantId]);

  const display = {
    name: safeText(insights.data?.header?.name ?? product?.name),
    sku: safeText(insights.data?.header?.sku ?? product?.sku),
    barcode: safeText(insights.data?.header?.barcode ?? product?.barcode),
    department: safeText(insights.data?.header?.department ?? product?.department),
    category: safeText(insights.data?.header?.category ?? product?.category),
    image_url: (currentVariant?.image_url) || insights.data?.header?.image_url || product?.image_url,
  };

  return (
    <div style={S.page}>
      {/* Title */}
      <div style={{ display:'flex', alignItems:'baseline', justifyContent:'space-between', marginBottom: 8 }}>
        <div style={S.h1}>Product Insights Report</div>
        <div style={S.small}>{dayjs().format('YYYY-MM-DD HH:mm')}</div>
      </div>

      {/* Header: image + product meta */}
      <div style={S.card}>
        <div style={S.headGrid}>
          <div>
            {display.image_url ? (
              <img
                src={absImage(display.image_url)}
                alt=""
                style={{ width: 360, height: 260, objectFit: 'contain', objectPosition:'center', borderRadius: 10, border: '1px solid #E6E9EE', background:'#fff', display:'block' }}
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            ) : (
              <div style={{
                width: 360, height: 260, borderRadius: 10, border: '1px solid #E6E9EE',
                background: '#F3F4F6', display:'grid', placeItems:'center', color:'#6B7280', fontWeight: 800,
              }}>No Image</div>
            )}
          </div>

          <div>
            <div style={{ fontWeight: 900, fontSize: 26 }}>{display.name || `#${productId}`}</div>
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
            <div style={{ ...S.small, marginTop: 4 }}>
              Variant: {currentVariant
                ? safeText(currentVariant.colour || currentVariant.color || currentVariant.description || currentVariant.name || `#${currentVariant.id}`)
                : (variantId == null ? '—' : `#${variantId}`)}
            </div>
            <div style={{ marginTop: 10 }}>
              <span style={S.badge}>Locations: <b>{byLocation.length || insights.data?.header?.locations || 0}</b></span>
            </div>

            {/* KPI Chips */}
            <div style={{ marginTop: 12 }}>
              <span style={{ ...S.badge, marginRight: 6 }}>Sellable: <b>{fmt3(kpis.sellable)}</b></span>
              <span style={{ ...S.badge, marginRight: 6 }}>Damaged: <b>{fmt3(kpis.damaged)}</b></span>
              <span style={{ ...S.badge, marginRight: 6 }}>Total current: <b>{fmt3(kpis.totalCurrent)}</b></span>
              <span style={{ ...S.badge, marginRight: 6 }}>Net sold (LT): <b>{fmt3(kpis.netSold)}</b></span>
              <span style={{ ...S.badge }}>Scrapped (LT): <b>{fmt3(kpis.scrapped ?? 0)}</b></span>
            </div>
          </div>
        </div>
      </div>

      {/* Water level */}
      <div style={S.card}>
        <div style={{ fontWeight: 800, marginBottom: 8 }}>Water level</div>

        {/* chips */}
        <div style={{ display:'flex', gap:8, flexWrap:'wrap', alignItems:'center', marginBottom: 8 }}>
          <span style={S.badge}>Min: <b>{minRaw == null ? '—' : fmt3(minRaw)}</b></span>
          <span style={S.badge}>Current: <b>{fmt3(currentQty)}</b></span>
          <span style={S.badge}>Max: <b>{maxRaw == null ? '—' : fmt3(maxRaw)}</b></span>
          <span style={S.badge}>Damaged: <b>{fmt3(damagedQty)}</b></span>
          {overMax  && <span style={{ ...S.badge, borderColor:'#f59e0b', color:'#92400e' }}>Over Max</span>}
          {belowMin && <span style={{ ...S.badge, borderColor:'#f59e0b', color:'#92400e' }}>Below Min</span>}
          {isDead   && <span style={{ ...S.badge, borderColor:'#EF4444', color:'#991b1b' }}>Dead stock</span>}
        </div>

        {/* Bar gauge */}
        <div style={{ display:'grid', placeItems:'start', width:'100%' }}>
          <div
            style={{
              position:'relative',
              width:'min(760px, 100%)',
              height: 48,
              margin:'6px 0',
              border:'1px solid #E6E9EE',
              borderRadius: 999,
              background:'#F3F4F6',
              overflow:'visible',
            }}
          >
            {/* current fill */}
            <div
              style={{
                position:'absolute', left:0, top:0, bottom:0,
                width: pos(currentQty),
                background: '#6366F1',
                borderRadius:999
              }}
            />
            {/* MIN tick */}
            {minRaw != null && (
              <div
                title={`Min ${fmt3(minRaw)}`}
                style={{
                  position:'absolute', left: pos(minRaw), top: -16, bottom: -16,
                  width: 6, background:'#F59E0B', transform:'translateX(-50%)'
                }}
              />
            )}
            {/* MAX tick */}
            {maxRaw != null && (
              <div
                title={`Max ${fmt3(maxRaw)}`}
                style={{
                  position:'absolute', left: pos(maxRaw), top: -16, bottom: -16,
                  width: 6, background:'#16A34A', transform:'translateX(-50%)'
                }}
              />
            )}
            {/* DAMAGED tick */}
            {damagedQty > 0 && (
              <div
                title={`Damaged ${fmt3(damagedQty)}`}
                style={{
                  position:'absolute', left: pos(damagedQty), top: -16, bottom: -16,
                  width: 6, background:'#B91C1C', transform:'translateX(-50%)'
                }}
              />
            )}
          </div>
        </div>

        {/* dead stock detail */}
        {isDead && (
          <div style={{ ...S.small, marginTop: 4, color:'#EF4444' }}>
            Dead for <b>{Math.max(0, (deadAge ?? 0) - (deadDays ?? 0))}</b> days
            {' '}(<strong>age</strong> {deadAge ?? '—'}d · <strong>rule</strong> {deadDays ?? '—'}d
            {anchorISO ? ` · anchor ${anchorISO}` : ''})
          </div>
        )}
      </div>

      {/* Breakdown: status mix + by location */}
      <div style={S.card}>
        <div style={{ fontWeight: 800, marginBottom: 8 }}>Breakdown</div>
        <div style={S.chartRow}>
          <div>
            <div style={{ fontWeight: 800, marginBottom: 8 }}>Status mix</div>
            {pieMix.length === 0 ? (
              <div style={S.small}>No data.</div>
            ) : (
              <div style={S.chartBox}>
                <PieChartJS ref={pieRef} data={pieData} options={pieOptions} />
              </div>
            )}
          </div>

          <div>
            <div style={{ fontWeight: 800, marginBottom: 8 }}>By location</div>
            {byLocation.length === 0 ? (
              <div style={S.small}>No balances found for this item.</div>
            ) : (
              <div style={{ ...S.chartBox, height: 420 }}>
                <BarChartJS ref={barRef} data={barData} options={barOptions} />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Location table (helps readability in PDFs) */}
      {byLocation.length > 0 && (
        <div style={S.card}>
          <div style={{ fontWeight: 800, marginBottom: 8 }}>Locations (detail)</div>
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>Location</th>
                <th style={S.th}>Sellable</th>
                <th style={S.th}>Damaged</th>
              </tr>
            </thead>
            <tbody>
              {byLocation.map((r, idx) => (
                <tr key={idx}>
                  <td style={S.td}>{labelForLocationRow(r)}</td>
                  <td style={S.td}>{fmt3(r.sellable)}</td>
                  <td style={S.td}>{fmt3(r.damaged)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Marker for Puppeteer to wait on */}
      {ready && <div id="print-ready" style={{ display: 'none' }} />}

      {/* Print stylesheet */}
      <style>{`
        @media print {
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          a { text-decoration: none; color: inherit; }
        }
      `}</style>
    </div>
  );
}