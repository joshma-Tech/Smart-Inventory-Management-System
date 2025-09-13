// src/api.js

/* =======================
   BASES
   ======================= */
const proto = window.location.protocol;          // "http:" or "https:"
const host  = window.location.hostname;          // "localhost" or LAN IP

// Always talk to the API Gateway
const API_BASE       = `${proto}//${host}:40001/product`;
const SUPPLIER_BASE  = `${proto}//${host}:40001/supplier`;
const MEDIA_BASE     = `${proto}//${host}:40001/product/media`;

/* =======================
   CORE REQUEST
   ======================= */
async function req(path, opts = {}) {
  const base = opts.base || API_BASE;
  const { base: _drop, ...rest } = opts;
  const hasBody =
    rest.body !== undefined && !(rest.body instanceof FormData);

  const res = await fetch(`${base}${path}`, {
    credentials: 'include', // send JWT cookie
    headers: {
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(rest.headers || {}),
    },
    ...rest,
  });

  // Handle auth/permission errors with a friendly event + throw
  if (res.status === 403) {
    let payload = null;
    try { payload = await res.json(); } catch {}
    const msg =
      (payload && (payload.error || payload.message)) || 'Access denied';
    const missingFromMsg =
      /missing '([^']+)'/i.exec(String(msg || ''))?.[1] || null;
    const missing = payload?.missing || missingFromMsg;
    try {
      window.dispatchEvent(new CustomEvent('app:forbidden', {
        detail: { message: msg, missing },
      }));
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
   SUPPLIERS (gateway:/supplier)
   ======================= */
export const listSuppliers = (params = {}) =>
  req(`/list?${new URLSearchParams(params).toString()}`, { base: SUPPLIER_BASE });

export const getSupplier = (id) =>
  req(`/view/${id}`, { base: SUPPLIER_BASE });

export const createSupplier = (data) =>
  req(`/create`, { method: 'POST', body: JSON.stringify(data), base: SUPPLIER_BASE });

export const updateSupplier = (id, data) =>
  req(`/update/${id}`, { method: 'PUT', body: JSON.stringify(data), base: SUPPLIER_BASE });

export const deleteSupplier = (id) =>
  req(`/delete/${id}`, { method: 'DELETE', base: SUPPLIER_BASE });

/* =======================
   PRODUCT ↔ SUPPLIER LINKS (gateway:/product)
   ======================= */
export const getProductSuppliers = (productId) =>
  req(`/products/${productId}/suppliers`);

export const linkProductSupplier = (productId, payload) =>
  req(`/products/${productId}/suppliers`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const setPrimarySupplier = (productId, supplierId) =>
  req(`/products/${productId}/suppliers/${supplierId}/primary`, {
    method: 'POST',
  });

export const unlinkProductSupplier = (productId, supplierId) =>
  req(`/products/${productId}/suppliers/${supplierId}`, {
    method: 'DELETE',
  });

/* =======================
   PRODUCTS (gateway:/product)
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

export const getHSN = (hsn) =>
  req(`/hsn-gst/${encodeURIComponent(hsn)}`);

export const createHSN = (data) =>
  req(`/hsn-gst`, { method: 'POST', body: JSON.stringify(data) });

export const updateHSN = (hsn, data) =>
  req(`/hsn-gst/${encodeURIComponent(hsn)}`, { method: 'PUT', body: JSON.stringify(data) });

export const deleteHSNSchedule = (hsn, effective_from) =>
  req(
    `/hsn-gst/${encodeURIComponent(hsn)}?${new URLSearchParams({ effective_from }).toString()}`,
    { method: 'DELETE' }
  );

/* =======================
   CATALOGS (names)
   ======================= */
export const listCategories  = () => req(`/categories`);
export const listDepartments = () => req(`/departments`);

/* =======================
   COLORS
   ======================= */
export const listColors = (params = {}) =>
  req(`/colors${Object.keys(params).length ? `?${new URLSearchParams(params).toString()}` : ''}`);

export const createColor = (data) =>
  req(`/colors`, { method: 'POST', body: JSON.stringify(data) });

/* =======================
   MEDIA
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
    const msg =
      (payload && (payload.error || payload.message)) || 'Access denied';
    const missingFromMsg =
      /missing '([^']+)'/i.exec(String(msg || ''))?.[1] || null;
    const missing = payload?.missing || missingFromMsg;
    try {
      window.dispatchEvent(new CustomEvent('app:forbidden', {
        detail: { message: msg, missing },
      }));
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
  // encodeURI keeps slashes in keys intact
  return `${MEDIA_BASE}/${encodeURI(key)}`;
}