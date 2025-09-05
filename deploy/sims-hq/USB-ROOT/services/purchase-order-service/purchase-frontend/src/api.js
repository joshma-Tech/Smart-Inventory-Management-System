// src/api.js
const proto = window.location.protocol;
const host  = window.location.hostname;

// If you prefer same-origin via nginx, use: `${proto}//${host}/api`
const API_ROOT            = `${proto}//${host}:40001`;
const PURCHASE_BASE       = `${API_ROOT}/purchase`;
const PURCHASE_MEDIA_BASE = `${API_ROOT}/purchase/media`;
const PRODUCT_BASE        = `${API_ROOT}/product`;
const SUPPLIER_BASE       = `${API_ROOT}/supplier`;

function toQS(params = {}) {
  const pruned = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  );
  const qs = new URLSearchParams(pruned).toString();
  return qs ? `?${qs}` : '';
}

async function req(path, { base = PURCHASE_BASE, method = 'GET', body, headers, params, signal } = {}) {
  const url = `${base}${path}${toQS(params)}`;
  const isForm = body instanceof FormData;

  const res = await fetch(url, {
    method,
    credentials: 'include',
    headers: {
      ...(!isForm && body ? { 'Content-Type': 'application/json' } : {}),
      ...(headers || {}),
    },
    body: isForm ? body : body ? JSON.stringify(body) : undefined,
    signal,
  });

  if (res.status === 403) {
    let payload = null; try { payload = await res.json(); } catch {}
    const msg = (payload && (payload.error || payload.message)) || 'Access denied';
    const missing = payload?.missing || null;
    try { window.dispatchEvent(new CustomEvent('app:forbidden', { detail: { message: msg, missing } })); } catch {}
    const err = new Error(msg);
    err.code = 'FORBIDDEN';
    err.missing = missing;
    throw err;
  }

  if (!res.ok) {
    let text = '';
    try { text = await res.text(); } catch {}
    throw new Error(text || `Request failed: ${res.status}`);
  }

  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json') ? res.json() : null;
}

/* ========= PURCHASE (existing) ========= */
export const listPOs      = (params = {}) => req(`/po`, { params });
export const getPO        = (id)          => req(`/po/${id}`);
export const createPO     = (body)        => req(`/po`, { method: 'POST', body });
export const updatePO     = (id, body)    => req(`/po/${id}`, { method: 'PUT',  body });
export const deletePO     = (id)          => req(`/po/${id}`, { method: 'DELETE' });

export const confirmPO    = (id)          => req(`/po/${id}/confirm`, { method: 'POST', body: {} });
export const cancelPO     = (id)          => req(`/po/${id}/cancel`,  { method: 'POST', body: {} });

export const addLine      = (id, body)           => req(`/po/${id}/lines`, { method: 'POST', body });
export const updateLine   = (id, lineId, body)   => req(`/po/${id}/lines/${lineId}`, { method: 'PUT', body });
export const deleteLine   = (id, lineId)         => req(`/po/${id}/lines/${lineId}`, { method: 'DELETE' });

export const addCharge    = (id, body)           => req(`/po/${id}/charges`, { method: 'POST', body });
export const updateCharge = (id, chargeId, body) => req(`/po/${id}/charges/${chargeId}`, { method: 'PUT', body });
export const deleteCharge = (id, chargeId)       => req(`/po/${id}/charges/${chargeId}`, { method: 'DELETE' });

export const addAttachment    = (id, formData /* FormData: {file} */) =>
  req(`/po/${id}/attachments`, { method: 'POST', body: formData });

export const deleteAttachment = (id, attId)      => req(`/po/${id}/attachments/${attId}`, { method: 'DELETE' });

export const listQcTemplates  = (params = {}) => req(`/qc/templates`, { params });

/* ========= SUPPLIER (for supplier pickers) ========= */
// Use whatever your Supplier service exposes. Typical:
export const listSuppliers   = (params = {}) =>
  req(`/list`, { base: SUPPLIER_BASE, params });        // supports ?q, ?limit, ?page

export const getSupplier     = (id) =>
  req(`/view/${id}`, { base: SUPPLIER_BASE });

/* ========= PRODUCT (for product pickers / linking) ========= */
export const listProducts    = (params = {}) =>
  req(`/products`, { base: PRODUCT_BASE, params });     // supports ?q, ?sku, ?limit

export const getProduct      = (id) =>
  req(`/products/${id}`, { base: PRODUCT_BASE });

/* Optional: Product↔Supplier link mgmt if you show vendor options per SKU */
export const getProductSuppliers = (productId) =>
  req(`/products/${productId}/suppliers`, { base: PRODUCT_BASE });

export const linkProductSupplier = (productId, payload) =>
  req(`/products/${productId}/suppliers`, { base: PRODUCT_BASE, method: 'POST', body: payload });

export const setPrimarySupplier = (productId, supplierId) =>
  req(`/products/${productId}/suppliers/${supplierId}/primary`, { base: PRODUCT_BASE, method: 'POST' });

export const unlinkProductSupplier = (productId, supplierId) =>
  req(`/products/${productId}/suppliers/${supplierId}`, { base: PRODUCT_BASE, method: 'DELETE' });

/* ========= PURCHASE MEDIA (for PO attachments if your service streams files) ========= */
export async function uploadPoFile(file) {
  const fd = new FormData();
  fd.append('file', file);
  // generic uploader under purchase/media
  return req(`/upload`, { base: PURCHASE_MEDIA_BASE, method: 'POST', body: fd });
}

export function poMediaURL(key) {
  return `${PURCHASE_MEDIA_BASE}/${encodeURIComponent(key)}`;
}