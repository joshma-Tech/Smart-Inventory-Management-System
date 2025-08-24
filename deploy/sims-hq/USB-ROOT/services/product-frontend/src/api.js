// src/api.js
const proto = window.location.protocol;      // "http:" or "https:"
const host  = window.location.hostname;      // localhost or LAN IP

// direct to API Gateway (no nginx /api prefix)
const API_BASE   = `${proto}//${host}:40001/product`;
const MEDIA_BASE = `${proto}//${host}:40001/product/media`;

// core request helper (same pattern you use elsewhere)
async function req(path, opts = {}) {
  const hasBody = opts.body !== undefined && !(opts.body instanceof FormData);

  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',                           // send jwt cookie
    headers: {
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.headers || {}),
    },
    ...opts,
  });

  if (res.status === 403) {
    let payload = null;
    try { payload = await res.json(); } catch {}
    const msg = (payload && (payload.error || payload.message)) || 'Access denied';
    const missingFromMsg = /missing '([^']+)'/i.exec(String(msg || ''))?.[1] || null;
    const missing = payload?.missing || missingFromMsg;

    try {
      window.dispatchEvent(new CustomEvent('app:forbidden', { detail: { message: msg, missing } }));
    } catch {}

    const err = new Error(msg);
    err.code = 'FORBIDDEN';
    if (missing) err.missing = missing;
    throw err;
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Request failed: ${res.status}`);
  }

  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json') ? res.json() : null;
}

/* =======================
   PRODUCTS
   ======================= */
export const listProducts = (params = {}) =>
  req(`/products?${new URLSearchParams(params).toString()}`);

export const getProduct = (id) =>
  req(`/products/${id}`);

export const createProduct = (data) =>
  req(`/products`, { method: 'POST', body: JSON.stringify(data) });

export const updateProduct = (id, data) =>
  req(`/products/${id}`, { method: 'PUT', body: JSON.stringify(data) });

export const deleteProduct = (id) =>
  req(`/products/${id}`, { method: 'DELETE' });

export const publishProduct = (id) =>
  req(`/products/${id}/publish`, { method: 'POST' });

/* =======================
   VARIANTS
   ======================= */
export const listVariants = (productId) =>
  req(`/products/${productId}/variants`);

export const createVariant = (payload) =>
  req(`/variants`, { method: 'POST', body: JSON.stringify(payload) });
// payload expects: { product_id, colour, image_url, description?, dimensions? }

export const updateVariant = (variantId, data) =>
  req(`/variants/${variantId}`, { method: 'PUT', body: JSON.stringify(data) });

export const toggleVariant = (variantId, is_active) =>
  req(`/variants/${variantId}/active`, {
    method: 'PUT',
    body: JSON.stringify({ is_active }),
  });
export const deleteVariant = (variantId) =>
  req(`/variants/${variantId}`, { method: 'DELETE' });


/* =======================
   UOMs
   ======================= */
export const getUOMs = (productId) =>
  req(`/products/${productId}/uoms`);

export const updateUOMs = (productId, data) =>
  req(`/products/${productId}/uoms`, { method: 'PUT', body: JSON.stringify(data) });

/* =======================
   PRICEBOOK
   ======================= */
export const getPricebook = (productId) =>
  req(`/products/${productId}/pricebook`);

export const updatePricebook = (productId, data) =>
  req(`/products/${productId}/pricebook`, { method: 'PUT', body: JSON.stringify(data) });

/* =======================
   HSN / GST MAP
   ======================= */
export const listHSN = (q) =>
  req(`/hsn-gst${q ? `?${new URLSearchParams({ q }).toString()}` : ''}`);

export const getHSN  = (hsn) =>
  req(`/hsn-gst/${encodeURIComponent(hsn)}`);

export const createHSN = (data) =>
  req(`/hsn-gst`, { method: 'POST', body: JSON.stringify(data) });

export const updateHSN = (hsn, data) =>
  req(`/hsn-gst/${encodeURIComponent(hsn)}`, { method: 'PUT', body: JSON.stringify(data) });

// NEW: delete a specific schedule row (needs effective_from)
export const deleteHSNSchedule = (hsn, effective_from) =>
  req(`/hsn-gst/${encodeURIComponent(hsn)}?${new URLSearchParams({ effective_from }).toString()}`, {
    method: 'DELETE'
  });



/* =======================
   MEDIA (via API Gateway)
   ======================= */
export async function uploadImage(file) {
  const fd = new FormData();
  fd.append('file', file);

  const res = await fetch(`${MEDIA_BASE}/upload`, {
    method: 'POST',
    credentials: 'include',
    body: fd,
  });

  if (res.status === 403) {
    let payload = null;
    try { payload = await res.json(); } catch {}
    const msg = (payload && (payload.error || payload.message)) || 'Access denied';
    const missingFromMsg = /missing '([^']+)'/i.exec(String(msg || ''))?.[1] || null;
    const missing = payload?.missing || missingFromMsg;
    try {
      window.dispatchEvent(new CustomEvent('app:forbidden', { detail: { message: msg, missing } }));
    } catch {}
    const err = new Error(msg);
    err.code = 'FORBIDDEN';
    if (missing) err.missing = missing;
    throw err;
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Upload failed: ${res.status}`);
  }
  return res.json(); // { ok, key, url }
}

export function mediaURL(key) {
  // stream through gateway (cache-friendly)
  return `${MEDIA_BASE}/${encodeURIComponent(key)}`;
}

  /* =======================
+   COLORS
+   ======================= */
export const listColors = () => req(`/colors`);
export const createColor = (data) =>
    req(`/colors`, { method: 'POST', body: JSON.stringify(data) });
