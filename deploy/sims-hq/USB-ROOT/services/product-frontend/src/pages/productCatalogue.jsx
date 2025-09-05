// pages/productCatalogue.jsx
import { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader';
import { listProducts } from '../api';

// Turned ON to fetch thumbnails/UOMs/labels using existing endpoints.
const ENABLE_HYDRATION = true;

const PLACEHOLDER = 'https://via.placeholder.com/240x240.png?text=No+Image';

// Simple JSON fetch helper (add auth header here if needed)
async function fetchJson(url, opts = {}) {
  const r = await fetch(url, { headers: { Accept: 'application/json' }, ...opts });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

export default function ProductCataloguePage() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  // Base list
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        const r = await listProducts(q ? { q } : {});
        if (!alive) return;
        setRows(r?.data || r || []);
        setErr('');
      } catch (e) {
        if (!alive) return;
        setErr(e.message || 'Failed to load products');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [q]);

  // Optional hydration for thumbnails + small meta
  useEffect(() => {
    if (!ENABLE_HYDRATION) return;
    if (!rows.length) return;
    // Avoid infinite loop: skip if already hydrated (thumbnail prop exists)
    if (rows.every(p => Object.prototype.hasOwnProperty.call(p, 'thumbnail'))) return;

    let alive = true;

    async function hydrate() {
      try {
        // Preload meta names for nice labels
        const [brands, cats, deps] = await Promise.all([
          fetchJson('/meta/brands').catch(() => ({ data: [] })),
          fetchJson('/meta/categories').catch(() => ({ data: [] })),
          fetchJson('/meta/departments').catch(() => ({ data: [] })),
        ]);
        const bMap = new Map((brands.data || []).map(x => [x.id, x.name]));
        const cMap = new Map((cats.data || []).map(x => [x.id, x.name]));
        const dMap = new Map((deps.data || []).map(x => [x.id, x.name]));

        const detailed = await Promise.all(rows.map(async (p) => {
          const det = await fetchJson(`/products/${p.id}`).catch(() => null);
          const data = det?.data || {};
          const variants = Array.isArray(data.variants) ? data.variants : [];
          const active = variants.filter(v => v.is_active !== false);

          // Choose first active variant image, else any variant image, else null
          const thumb =
            active.find(v => v.image_url)?.image_url ??
            variants.find(v => v.image_url)?.image_url ??
            null;

          // A few UOM pills (deduped)
          const uoms = Array.from(new Set((data.uoms || []).map(u => u.sell_uom))).slice(0, 3);

          return {
            ...p,
            thumbnail: thumb,
            uoms,
            variant_count_active: active.length,
            brand: bMap.get(p.brand_id),
            category: cMap.get(p.category_id),
            department: dMap.get(p.department_id),
          };
        }));

        if (alive) setRows(detailed);
      } catch {
        // ignore; base list still renders
      }
    }

    hydrate();
    return () => { alive = false; };
  }, [rows]);

  return (
    <div className="p-4">
      <PageHeader
        title="Product Catalogue"
        right={(
          <input
            className="border rounded px-3 py-2 text-sm w-56 focus:outline-none focus:ring"
            placeholder="Search…"
            value={q}
            onChange={e => setQ(e.target.value)}
          />
        )}
      />

      {err && <div className="text-red-600 mb-3">{err}</div>}

      {/* Loading skeletons */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="border rounded-xl p-4 animate-pulse">
              <div className="bg-gray-200 h-40 w-full rounded-lg mb-3" />
              <div className="h-4 bg-gray-200 rounded w-2/3 mb-2" />
              <div className="h-3 bg-gray-200 rounded w-1/3" />
            </div>
          ))}
        </div>
      )}

      {!loading && rows.length === 0 && (
        <div className="text-sm text-gray-500 border rounded-xl p-8 text-center">
          No products yet.
        </div>
      )}

      {!loading && rows.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {rows.map((p) => (
            <div key={p.id} className="border rounded-2xl overflow-hidden hover:shadow-md transition">
              {/* Image */}
              <div className="aspect-square bg-gray-50 flex items-center justify-center">
                <img
                  src={p.thumbnail || PLACEHOLDER}
                  alt={p.name || 'Product image'}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              </div>

              {/* Body */}
              <div className="p-4">
                <div className="text-sm text-gray-400">#{p.id}</div>
                <div className="font-medium truncate" title={p.name}>{p.name || p.title}</div>

                <div className="mt-2 flex items-center gap-2 text-xs text-gray-600">
                  <span className="px-2 py-0.5 border rounded bg-gray-50 font-mono">
                    {p.barcode || p.code || p.sku || '—'}
                  </span>
                  <span className="ml-auto text-gray-500">
                    Active: {String(p.is_active ?? true)}
                  </span>
                </div>

                {/* Chips */}
                <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                  {p.uoms?.length
                    ? p.uoms.map((u) => (
                        <span key={u} className="px-2 py-0.5 rounded-full bg-gray-100 border">{u}</span>
                      ))
                    : <span className="px-2 py-0.5 rounded-full bg-gray-100 border">UOM</span>}

                  {p.gst_rate != null
                    ? (
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200">
                        HSN {p.hsn_code} · {p.gst_rate}%
                      </span>
                    )
                    : <span className="px-2 py-0.5 rounded-full bg-gray-100 border">HSN/GST</span>}
                </div>

                {(p.brand || p.category || p.department) && (
                  <div className="mt-3 text-[11px] text-gray-500 truncate">
                    {[p.brand, p.category, p.department].filter(Boolean).join(' · ')}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}