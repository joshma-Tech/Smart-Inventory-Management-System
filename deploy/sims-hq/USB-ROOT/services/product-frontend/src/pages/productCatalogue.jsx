// src/pages/productCatalogue.jsx
import { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader';
import {
  listProducts,
  getProduct,
  mediaURL,
  listCategories,
  listDepartments,
} from '../api';

const ENABLE_HYDRATION = true;
const PLACEHOLDER = 'https://via.placeholder.com/120x120.png?text=No+Image';

/* ----------------------------- helpers ----------------------------- */

// Does a variant appear to have an image?
function hasAnyImage(v) {
  return Boolean(
    v?.image_key || v?.imageKey ||
    v?.image_url || v?.imageUrl || v?.image
  );
}

// Build a fetchable URL for a variant thumbnail
function variantThumbURL(v) {
  if (!v) return null;

  // 1) explicit key
  const key = v.image_key || v.imageKey;
  if (key) return mediaURL(key);

  // 2) url-ish fields
  const url = v.image_url || v.imageUrl || v.image;
  if (!url) return null;

  // absolute
  if (/^https?:\/\//i.test(url)) return url;

  // stored as /product/media/<encodedKey>
  if (url.startsWith('/product/media/')) {
    const encoded = url.replace(/^\/product\/media\//, '');
    let decoded;
    try { decoded = decodeURIComponent(encoded); } catch { decoded = encoded; }
    return mediaURL(decoded);
  }

  // treat as raw key
  return mediaURL(url);
}

// normalize API payloads: [], {data:[]}, {rows:[]}
const toArray = (val) =>
  Array.isArray(val) ? val :
  Array.isArray(val?.data) ? val.data :
  Array.isArray(val?.rows) ? val.rows : [];

/* ------------------------------- page ------------------------------- */

export default function ProductCataloguePage() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('list');

  // Name lookups (id -> name)
  const [catMap, setCatMap] = useState({});
  const [deptMap, setDeptMap] = useState({});

  // Load catalogs once (best-effort; UI still renders without them)
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [catsP, deptsP] = await Promise.allSettled([
          listCategories(),
          listDepartments(),
        ]);

        const cats = catsP.status === 'fulfilled' ? toArray(catsP.value) : [];
        const depts = deptsP.status === 'fulfilled' ? toArray(deptsP.value) : [];

        const cm = {};
        for (const c of cats) {
          const id = c?.id ?? c?.ID ?? c?.category_id;
          if (id != null) cm[id] = c?.name ?? c?.title ?? String(id);
        }

        const dm = {};
        for (const d of depts) {
          const id = d?.id ?? d?.ID ?? d?.department_id;
          if (id != null) dm[id] = d?.name ?? d?.title ?? String(id);
        }

        if (alive) {
          setCatMap(cm);
          setDeptMap(dm);
        }
      } catch { /* ignore */ }
    })();
    return () => { alive = false; };
  }, []);

  // 1) Base list (via API gateway)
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

  // 2) Hydrate each product with: thumbnail + raw IDs (do NOT set names here)
  useEffect(() => {
    if (!ENABLE_HYDRATION) return;
    if (!rows.length) return;

    // prevent loops: skip once hydrated (only check fields we add)
    const hydratedAlready = rows.every(p =>
      Object.prototype.hasOwnProperty.call(p, 'thumbnail') &&
      Object.prototype.hasOwnProperty.call(p, 'category_id') &&
      Object.prototype.hasOwnProperty.call(p, 'department_ids')
    );
    if (hydratedAlready) return;

    let alive = true;

    (async () => {
      try {
        const detailed = await Promise.all(
          rows.map(async (p) => {
            try {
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

              // Keep ONLY raw IDs here; names are derived during render
              const category_id =
                data.category_id ?? data.categoryId ??
                (typeof data.category === 'number' ? data.category : undefined) ??
                p.category_id ?? null;

              const department_ids =
                Array.isArray(data.department_ids) ? data.department_ids :
                Array.isArray(data.departmentIds) ? data.departmentIds :
                (data.department_id != null ? [data.department_id] :
                 (Array.isArray(p.department_ids) ? p.department_ids : []));

              return {
                ...p,
                thumbnail: thumb,
                category_id,
                department_ids,
                variant_count_active: actives.length,
              };
            } catch {
              return { ...p, thumbnail: null };
            }
          })
        );
        if (alive) setRows(detailed);
      } catch {
        /* base list still renders */
      }
    })();

    return () => { alive = false; };
  }, [rows]);

  // 3) Derive visible labels using whatever we have:
  //    1) names returned by API (category_name, department_name(s))
  //    2) else: map IDs through catMap/deptMap
  const rowsDecorated = rows.map((p) => {
    const categoryName =
      p.category_name ??
      p.category?.name ??
      (p.category_id != null ? (catMap[p.category_id] || '—') : '—');

    // Prefer array from API, then single name, then map by ids
    const deptNamesFromApi =
      (Array.isArray(p.department_names) && p.department_names.length ? p.department_names :
       (p.department_name ? [p.department_name] : null));

    const departments =
      deptNamesFromApi ??
      (Array.isArray(p.department_ids)
        ? p.department_ids.map(id => deptMap[id]).filter(Boolean)
        : []);

    return {
      ...p,
      categoryName,
      departments: departments.slice(0, 3),
    };
  });

  /* ------------------------------ render ------------------------------ */

  const Toolbar = (
    <div className="flex items-center gap-2">
      <input
        className="border rounded px-3 py-2 text-sm w-56 focus:outline-none focus:ring"
        placeholder="Search…"
        value={q}
        onChange={e => setQ(e.target.value)}
      />
      <div className="ml-2 inline-flex rounded-lg overflow-hidden border">
        <button
          type="button"
          className={`px-3 py-2 text-sm ${view === 'list' ? 'bg-gray-100 font-medium' : 'bg-white'}`}
          onClick={() => setView('list')}
          title="List view"
        >
          List
        </button>
        <button
          type="button"
          className={`px-3 py-2 text-sm ${view === 'grid' ? 'bg-gray-100 font-medium' : 'bg-white'}`}
          onClick={() => setView('grid')}
          title="Grid view"
        >
          Grid
        </button>
      </div>
    </div>
  );

  return (
    <div className="p-4">
      <PageHeader title="Product Catalogue" right={Toolbar} />

      {err && <div className="text-red-600 mb-3">{err}</div>}

      {/* Loading skeleton */}
      {loading && (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-16 rounded-lg border animate-pulse bg-gray-100" />
          ))}
        </div>
      )}

      {/* Empty */}
      {!loading && rowsDecorated.length === 0 && (
        <div className="text-sm text-gray-500 border rounded-xl p-8 text-center">
          No products yet.
        </div>
      )}

      {/* LIST VIEW */}
      {!loading && rowsDecorated.length > 0 && view === 'list' && (
        <div className="overflow-auto rounded-xl border">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr className="text-left">
                <th className="px-4 py-3 w-14">ID</th>
                <th className="px-4 py-3 w-16">Image</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Barcode</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">HSN / GST</th>
                <th className="px-4 py-3">Variants</th>
                <th className="px-4 py-3">Active</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rowsDecorated.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="px-4 py-2 text-gray-500">#{p.id}</td>
                  <td className="px-4 py-2">
                    <div className="h-12 w-12 rounded bg-gray-100 overflow-hidden ring-1 ring-gray-200">
                      <img
                        src={p.thumbnail || PLACEHOLDER}
                        alt={p.name || 'Product image'}
                        className="h-full w-full object-cover"
                        loading="lazy"
                        onError={(e) => { e.currentTarget.src = PLACEHOLDER; }}
                      />
                    </div>
                  </td>
                  <td className="px-4 py-2">
                    <div className="font-medium truncate" title={p.name}>{p.name || p.title}</div>
                  </td>
                  <td className="px-4 py-2">
                    <span className="px-2 py-0.5 border rounded bg-white font-mono text-xs">
                      {p.barcode || p.code || p.sku || '—'}
                    </span>
                  </td>

                  {/* Category name */}
                  <td className="px-4 py-2">
                    <span className="px-2 py-0.5 rounded-full bg-gray-100 border text-[11px]">
                      {p.categoryName || '—'}
                    </span>
                  </td>

                  {/* Department name(s) */}
                  <td className="px-4 py-2">
                    <div className="flex flex-wrap gap-1">
                      {(p.departments?.length ? p.departments : ['—']).map((d, i) => (
                        <span key={`${d}-${i}`} className="px-2 py-0.5 rounded-full bg-gray-100 border text-[11px]">
                          {d}
                        </span>
                      ))}
                    </div>
                  </td>

                  <td className="px-4 py-2">
                    {p.gst_rate != null ? (
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[11px]">
                        HSN {p.hsn_code} · {p.gst_rate}%
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-gray-100 border text-[11px]">
                        HSN/GST
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-gray-600">{p.variant_count_active ?? '—'}</td>
                  <td className="px-4 py-2">
                    <span className={`px-2 py-0.5 rounded text-[11px] border ${
                      (p.is_active ?? true)
                        ? 'bg-green-50 border-green-200 text-green-700'
                        : 'bg-gray-50 border-gray-200 text-gray-500'
                    }`}>
                      {String(p.is_active ?? true)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* GRID VIEW */}
      {!loading && rowsDecorated.length > 0 && view === 'grid' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {rowsDecorated.map((p) => (
            <div key={p.id} className="border rounded-2xl overflow-hidden hover:shadow-md transition">
              <div className="aspect-[4/3] bg-gray-50 flex items-center justify-center">
                <img
                  src={p.thumbnail || PLACEHOLDER}
                  alt={p.name || 'Product image'}
                  className="h-full w-full object-cover"
                  loading="lazy"
                  onError={(e) => { e.currentTarget.src = PLACEHOLDER; }}
                />
              </div>
              <div className="p-4">
                <div className="text-sm text-gray-400">#{p.id}</div>
                <div className="font-medium truncate" title={p.name}>{p.name || p.title}</div>

                <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                  {/* Category */}
                  <span className="px-2 py-0.5 rounded-full bg-gray-100 border">
                    {p.categoryName || '—'}
                  </span>

                  {/* Departments */}
                  {(p.departments?.length ? p.departments : ['—']).map((d, i) => (
                    <span key={`${d}-${i}`} className="px-2 py-0.5 rounded-full bg-gray-100 border">
                      {d}
                    </span>
                  ))}

                  {/* HSN/GST */}
                  {p.gst_rate != null ? (
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200">
                      HSN {p.hsn_code} · {p.gst_rate}%
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-gray-100 border">
                      HSN/GST
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}