// pages/productCatalogue.jsx
import { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader';
import { listProducts, getProduct, mediaURL } from '../api';

const ENABLE_HYDRATION = true;
const PLACEHOLDER = 'https://via.placeholder.com/240x240.png?text=No+Image';

// Does a variant object appear to have an image?
function hasAnyImage(v) {
  return Boolean(
    v?.image_key || v?.imageKey ||
    v?.image_url || v?.imageUrl || v?.image
  );
}

// Turn whatever the variant carries into a fetchable URL on the gateway.
// - If we have a raw key -> use mediaURL(key)
// - If we have a stored path like `/product/media/<encodedKey>` -> decode the tail and use mediaURL(key)
// - If we have a plain absolute URL -> return as-is
function variantThumbURL(v) {
  if (!v) return null;

  // 1) explicit key
  const key = v.image_key || v.imageKey;
  if (key) return mediaURL(key);

  // 2) url-ish fields
  const url = v.image_url || v.imageUrl || v.image;
  if (!url) return null;

  // absolute URL already
  if (/^https?:\/\//i.test(url)) return url;

  // stored as /product/media/<encodedKey>
  if (url.startsWith('/product/media/')) {
    const encoded = url.replace(/^\/product\/media\//, '');
    let decoded;
    try { decoded = decodeURIComponent(encoded); } catch { decoded = encoded; }
    return mediaURL(decoded);
  }

  // treat as a raw key (e.g., "products/2025/09/05/img.png")
  return mediaURL(url);
}

export default function ProductCataloguePage() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  // 1) Base list (goes through API gateway via listProducts)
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

  // 2) Hydrate each product with thumbnail & a few UOMs (CALL THE GATEWAY)
  useEffect(() => {
    if (!ENABLE_HYDRATION) return;
    if (!rows.length) return;
    // prevent loops: skip once each row has 'thumbnail' key
    if (rows.every(p => Object.prototype.hasOwnProperty.call(p, 'thumbnail'))) return;

    let alive = true;

    (async () => {
      try {
        const detailed = await Promise.all(
          rows.map(async (p) => {
            try {
              // IMPORTANT: this hits the gateway (via ../api)
              const res = await getProduct(p.id);
              const data = res?.data || res || {};

              const variants = Array.isArray(data.variants) ? data.variants : [];
              const actives = variants.filter(v => v.is_active !== false);

              // Prefer an active variant with an image → any variant with an image → first active → first any
              const chosen =
                actives.find(hasAnyImage) ??
                variants.find(hasAnyImage) ??
                actives[0] ??
                variants[0];

              const thumb = variantThumbURL(chosen) || null;

              // UOM chips (dedupe)
              const uoms = Array.from(
                new Set((Array.isArray(data.uoms) ? data.uoms : []).map(u => u.sell_uom || u.uom))
              ).slice(0, 3);

              return { ...p, thumbnail: thumb, uoms, variant_count_active: actives.length };
            } catch {
              return { ...p, thumbnail: null };
            }
          })
        );
        if (alive) setRows(detailed);
      } catch {
        /* ignore; base list still renders */
      }
    })();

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
                  onError={(e) => { e.currentTarget.src = PLACEHOLDER; }}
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
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}