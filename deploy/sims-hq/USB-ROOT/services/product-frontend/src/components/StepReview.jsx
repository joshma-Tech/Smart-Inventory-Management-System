// src/components/StepReview.jsx
import React, { useEffect, useMemo, useState } from 'react';
import {
  getProduct,
  listVariants,
  getUOMs,
  getPricebook,
  getProductSuppliers,
  getSupplier,
  mediaURL,
} from '../api';

/* small helper for label lookups from product-service */
const API_BASE = `${window.location.protocol}//${window.location.hostname}:40001/product`;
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

// normalize variant image url (works with /product/media/<key> or raw keys or absolute)
const ensureMediaURL = (src) => {
  if (!src || typeof src !== 'string') return '';
  if (/^https?:\/\//i.test(src)) return src;
  if (src.startsWith('/product/media/')) {
    const key = src.slice('/product/media/'.length);
    try { return mediaURL(decodeURIComponent(key)); } catch { return mediaURL(key); }
  }
  return mediaURL(src);
};

export default function StepReview({ product, onJump, onDone }) {
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  // server data
  const [prod, setProd] = useState(null);
  const [variants, setVariants] = useState([]);
  const [uoms, setUoms] = useState([]);
  const [pricebook, setPricebook] = useState([]);
  const [links, setLinks] = useState([]); // [{product_id,supplier_id,is_primary,...}]
  const [supplierMap, setSupplierMap] = useState({}); // id -> {name,...}

  // label maps (for pretty identity)
  const [deptMap, setDeptMap] = useState({});
  const [catMap, setCatMap] = useState({});
  const [brandMap, setBrandMap] = useState({});
  const [gstRate, setGstRate] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadAll() {
      if (!product?.id) return;
      setLoading(true); setErr('');

      try {
        const [p, v, u, pb, lk] = await Promise.all([
          getProduct(product.id).catch(() => null),
          listVariants(product.id).catch(() => []),
          getUOMs(product.id).catch(() => []),
          getPricebook(product.id).catch(() => []),
          getProductSuppliers(product.id).catch(() => ({ data: [] })),
        ]);

        if (cancelled) return;

        const pdata = p?.data ?? p ?? null;
        setProd(pdata);

        const vlist = (v?.data ?? v ?? []).filter(x => Number(x?.id) > 0);
        setVariants(vlist);

        setUoms(u?.data ?? u ?? []);
        setPricebook(pb?.data ?? pb ?? []);
        const linkRows = lk?.data ?? lk ?? [];
        setLinks(Array.isArray(linkRows) ? linkRows : []);

        // refs: departments, categories, brands (for nice names)
        try {
          const [deps, cats, brs] = await Promise.all([
            getJSON('/departments').catch(() => null),
            getJSON('/categories').catch(() => null),
            getJSON('/brands').catch(() => null),
          ]);
          if (!cancelled) {
            if (deps?.data) setDeptMap(Object.fromEntries(deps.data.map(d => [String(d.id), d.name])));
            if (cats?.data) setCatMap(Object.fromEntries(cats.data.map(d => [String(d.id), d.name])));
            if (brs?.data)  setBrandMap(Object.fromEntries(brs.data.map(d => [String(d.id), d.name])));
          }
        } catch {}

        // GST (optional, from HSN)
        const hsn = pdata?.hsn_code ? String(pdata.hsn_code) : '';
        if (hsn) {
          try {
            const g = await getJSON(`/hsn-gst/${encodeURIComponent(hsn)}`).catch(() => null);
            if (!cancelled) setGstRate(g?.data?.gst_rate ?? g?.gst_rate ?? '');
          } catch { /* ignore */ }
        } else {
          setGstRate('');
        }

        // resolve supplier names (via supplier service through gateway)
        const uniqueIds = [...new Set((linkRows || []).map(r => r.supplier_id).filter(Boolean))];
        if (uniqueIds.length) {
          try {
            const pairs = await Promise.all(uniqueIds.map(async (id) => {
              try {
                const res = await getSupplier(id);
                const d = res?.data ?? res ?? {};
                const name = d?.name || d?.supplier_name || d?.company_name || `Supplier #${id}`;
                return [String(id), { name, raw: d }];
              } catch {
                return [String(id), { name: `Supplier #${id}` }];
              }
            }));
            if (!cancelled) setSupplierMap(Object.fromEntries(pairs));
          } catch { /* ignore supplier names if this fails */ }
        } else {
          setSupplierMap({});
        }
      } catch (e) {
        if (!cancelled) setErr(e?.message || 'Failed to load review data');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadAll();
    return () => { cancelled = true; };
  }, [product?.id]);

  /* derived helpers */
  const productCols = useMemo(() => {
    const p = prod || {};
    const name    = p.name || p.product_name || p.title || '—';
    const barcode = p.barcode || p.product_barcode || '—';

    const dept = p.department?.name
      || (p.department_id != null ? deptMap[String(p.department_id)] : null);
    const cat  = p.category?.name
      || (p.category_id    != null ? catMap[String(p.category_id)]   : null);
    const brand = p.brand?.name
      || (p.brand_id       != null ? brandMap[String(p.brand_id)]    : null);

    return {
      name,
      barcode,
      dept:  dept  || '—',
      cat:   cat   || '—',
      brand: brand || '—',
      hsn:   p.hsn_code || '—',
      shortcut: p.shortcut_code || p.nick || '—',
      id: p.id,
    };
  }, [prod, deptMap, catMap, brandMap]);

  const uomsForVariant = (variant_id) => {
    const set = new Set(
      (uoms || [])
        .filter(r => r.variant_id == null || r.variant_id === variant_id)
        .map(r => r.sell_uom)
    );
    return Array.from(set);
  };

  const activeMRPs = useMemo(() => {
    const map = new Map(); // key `${variant_id}|${sell_uom}` -> {active, total}
    (pricebook || []).forEach(r => {
      const key = `${r.variant_id}|${r.sell_uom}`;
      const prev = map.get(key) || { active: 0, total: 0 };
      prev.total += 1;
      if (r.is_active) prev.active += 1;
      map.set(key, prev);
    });
    return map;
  }, [pricebook]);

  if (!product?.id) {
    return (
      <section className="prod-scope">
        <div className="max-w-5xl mx-auto px-4 py-6">
          <div className="um-title">Review &amp; Finish</div>
          <div className="um-msg">No product selected yet.</div>
        </div>
      </section>
    );
  }

  return (
    <section className="prod-scope">
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="flex items-start justify-between gap-3">
          <div className="um-title">Review &amp; Finish</div>
          <div className="flex items-center gap-3">
            <button type="button" className="btn" onClick={() => onJump?.(0)}>Edit identity</button>
            <button type="button" className="btn primary" onClick={() => onDone?.()}>Done</button>
          </div>
        </div>

        {loading && <div className="mt-2 text-sm text-gray-600">Loading…</div>}
        {err && <div className="mt-2 text-sm text-red-600">{String(err)}</div>}

        {/* Identity summary */}
        <div className="mt-4 border rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <div className="text-base font-bold">Product identity</div>
            <button type="button" className="btn sm" onClick={() => onJump?.(0)}>Edit</button>
          </div>

          <div className="meta-grid mt-3">
            <div className="kv"><div className="kv-k">Product ID</div><div className="kv-v">{productCols.id ?? '—'}</div></div>
            <div className="kv"><div className="kv-k">Barcode</div><div className="kv-v">{productCols.barcode}</div></div>
            <div className="kv"><div className="kv-k">Name</div><div className="kv-v">{productCols.name}</div></div>
            <div className="kv"><div className="kv-k">Nick code</div><div className="kv-v">{productCols.shortcut}</div></div>
            <div className="kv"><div className="kv-k">Department</div><div className="kv-v">{productCols.dept}</div></div>
            <div className="kv"><div className="kv-k">Category</div><div className="kv-v">{productCols.cat}</div></div>
            <div className="kv"><div className="kv-k">Brand</div><div className="kv-v">{productCols.brand}</div></div>
            <div className="kv"><div className="kv-k">HSN</div><div className="kv-v">{productCols.hsn}</div></div>
            <div className="kv"><div className="kv-k">GST (%)</div><div className="kv-v">{gstRate === '' ? '—' : gstRate}</div></div>
          </div>
        </div>

        {/* Variants */}
        <div className="mt-6 border rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <div className="text-base font-bold">Variants ({variants.length})</div>
            <button type="button" className="btn sm" onClick={() => onJump?.(1)}>Edit</button>
          </div>

          {variants.length === 0 ? (
            <div className="text-sm text-gray-600 mt-2">No variants added yet.</div>
          ) : (
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14, marginTop: 12 }}>
              {variants.map(v => {
                const img = ensureMediaURL(v.image_url || v.image_key);
                const d = v.dimensions || {};
                return (
                  <div key={v.id} className="border rounded-xl p-3 bg-white" style={{ borderColor: 'var(--prod-border)' }}>
                    <div className="h-36 w-full rounded-lg overflow-hidden border" style={{ borderColor: 'var(--prod-border)', background:'#f3f4f6' }}>
                      {img ? <img src={img} alt={v.colour} style={{ width:'100%', height:'100%', objectFit:'cover' }}
                                   onError={(e)=>{ e.currentTarget.style.display='none'; }} /> : null}
                    </div>
                    <div className="mt-2 font-semibold">{v.colour || '—'} <span className="text-xs text-gray-500">#{v.id}</span></div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {'length' in d && <span className="pill">L: {d.length}</span>}
                      {'width'  in d && <span className="pill">W: {d.width}</span>}
                      {'height' in d && <span className="pill">H: {d.height}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* UOMs */}
        <div className="mt-6 border rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <div className="text-base font-bold">Units of Measure</div>
            <button type="button" className="btn sm" onClick={() => onJump?.(2)}>Edit</button>
          </div>

          {variants.length === 0 ? (
            <div className="text-sm text-gray-600 mt-2">Add a variant first.</div>
          ) : (
            <table className="w-full mt-3">
              <thead>
                <tr>
                  <th style={{ width: 120 }}>Variant ID</th>
                  <th>Colour</th>
                  <th>UOMs used</th>
                </tr>
              </thead>
              <tbody>
                {variants.map(v => {
                  const list = uomsForVariant(v.id);
                  return (
                    <tr key={`uom-${v.id}`}>
                      <td>#{v.id}</td>
                      <td>{v.colour || '—'}</td>
                      <td>
                        {list.length ? (
                          <div className="flex flex-wrap gap-1">
                            {list.map(u => <span key={u} className="pill">{u}</span>)}
                          </div>
                        ) : <span className="text-xs text-gray-500">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pricebook */}
        <div className="mt-6 border rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <div className="text-base font-bold">Pricebook (MRPs)</div>
            <button type="button" className="btn sm" onClick={() => onJump?.(3)}>Edit</button>
          </div>

          {variants.length === 0 ? (
            <div className="text-sm text-gray-600 mt-2">Add a variant + UOMs to set MRPs.</div>
          ) : (
            <table className="w-full mt-3">
              <thead>
                <tr>
                  <th style={{ width: 120 }}>Variant ID</th>
                  <th>Colour</th>
                  <th>MRP summary</th>
                </tr>
              </thead>
              <tbody>
                {variants.map(v => {
                  const list = uomsForVariant(v.id);
                  return (
                    <tr key={`pb-${v.id}`}>
                      <td>#{v.id}</td>
                      <td>{v.colour || '—'}</td>
                      <td>
                        {list.length ? (
                          <div className="flex flex-wrap gap-1">
                            {list.map(u => {
                              const key = `${v.id}|${u}`;
                              const s = activeMRPs.get(key) || { active: 0, total: 0 };
                              const tone = s.active > 0 ? 'ok' : (s.total > 0 ? 'warn' : 'danger');
                              return (
                                <span key={u} className={`pill ${tone}`}>
                                  {u}: {s.active} active {s.total > s.active ? ` / ${s.total} total` : ''}
                                </span>
                              );
                            })}
                          </div>
                        ) : <span className="text-xs text-gray-500">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          <div className="text-xs text-gray-600 mt-2">
            Rule: every UOM on every variant should have at least one <b>active</b> MRP.
          </div>
        </div>

        {/* Supplier links */}
        <div className="mt-6 border rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <div className="text-base font-bold">Supplier links</div>
            <button type="button" className="btn sm" onClick={() => onJump?.(4)}>Edit</button>
          </div>

          {!links.length ? (
            <div className="text-sm text-gray-600 mt-2">No suppliers linked yet.</div>
          ) : (
            <ul className="mt-3 divide-y" style={{ borderColor: 'var(--prod-border)' }}>
              {links.map(l => {
                const s = supplierMap[String(l.supplier_id)] || {};
                return (
                  <li key={`${l.product_id}-${l.supplier_id}`} className="py-2 flex items-center justify-between">
                    <div className="font-medium">{s.name || `Supplier #${l.supplier_id}`}</div>
                    <div className="flex items-center gap-2">
                      {l.is_primary ? <span className="pill ok">Primary</span> : <span className="pill">Secondary</span>}
                      {l.locked_by_po ? <span className="pill warn">Locked by PO</span> : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Final CTA */}
        <div className="mt-8 flex items-center justify-end gap-3">
          <button type="button" className="btn" onClick={() => onJump?.(0)}>Back to Identity</button>
          <button type="button" className="btn primary" onClick={() => onDone?.()}>Done</button>
        </div>
      </div>
    </section>
  );
}