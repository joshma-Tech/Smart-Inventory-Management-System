// src/api.js

/* ============================================================
   Base URLs
   - Uses absolute http(s)://<host>:40001 by default (API-Gateway)
   - You can override at runtime by setting window.__API_ROOT__
   ============================================================ */
const host = window.location.hostname;
// 40001 is plain HTTP in dev — do NOT copy window.location.protocol
const DEV_GATEWAY = `http://${host}:40001`;

// Allow a global override (handy for staging/prod), else default:
export const API_ROOT = window.__API_ROOT__ || DEV_GATEWAY;
export const CUSTOMER_BASE  = `${API_ROOT}/customer`;        // CRUD, export, children
export const CUSTOMER_MEDIA = `${API_ROOT}/customer/media`;  // uploads + GET media
export const CUSTOMER_PING  = `${API_ROOT}/customer/ping`;

/* ============================================================
   Small helpers
   ============================================================ */
export const pingCustomer = () =>
  fetch(CUSTOMER_PING, { credentials: 'include' });

function toQS(params = {}) {
  const pruned = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  );
  const qs = new URLSearchParams(pruned).toString();
  return qs ? `?${qs}` : '';
}

/**
 * Generic request wrapper
 * - base:  base URL (defaults to CUSTOMER_BASE)
 * - method: GET/POST/PUT/DELETE
 * - body: object or FormData
 * - params: query params object
 * - response: 'json' | 'blob' | 'text'  (default 'json')
 */
async function req(
  path,
  { base = CUSTOMER_BASE, method = 'GET', body, headers, params, signal, response = 'json' } = {}
) {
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

  // Permission catcher
  if (res.status === 403) {
    let payload = null; try { payload = await res.json(); } catch {}
    const msg = (payload && (payload.error || payload.message)) || 'Access denied';
    const missing = payload?.missing || null;
    try { window.dispatchEvent(new CustomEvent('app:forbidden', { detail: { message: msg, missing } })); } catch {}
    const err = new Error(msg); err.code = 'FORBIDDEN'; err.missing = missing; throw err;
  }

  if (!res.ok) {
    let text = '';
    try { text = await res.text(); } catch {}
    throw new Error(text || `Request failed: ${res.status}`);
  }

  if (response === 'blob') return res.blob();
  if (response === 'text') return res.text();

  // default: json (handle 204)
  const ct = res.headers.get('content-type') || '';
  if (!ct) return null;
  return ct.includes('application/json') ? res.json() : null;
}

/* ============================================================
   CUSTOMERS (CRUD + Export)
   Routes (via gateway):
     GET    /customer/list                     → list
     GET    /customer/view/:id                 → get one (supports ?include=branches,contacts)
     POST   /customer/create                   → create
     PUT    /customer/update/:id               → update
     DELETE /customer/delete/:id               → delete
     GET    /customer/export                   → CSV
   ============================================================ */

export const listCustomers = (params = {}, opt) =>
  // NOTE: must call /list (calling "/" causes the 404 you saw)
  req('/list', { params, ...(opt || {}) });

export const getCustomer = (id, params = {}, opt) =>
  req(`/view/${encodeURIComponent(id)}`, { params, ...(opt || {}) });

export const createCustomer = (body, opt) =>
  req('/create', { method: 'POST', body, ...(opt || {}) });

export const updateCustomer = (id, body, opt) =>
  req(`/update/${encodeURIComponent(id)}`, { method: 'PUT', body, ...(opt || {}) });

export const deleteCustomer = (id, opt) =>
  req(`/delete/${encodeURIComponent(id)}`, { method: 'DELETE', ...(opt || {}) });

// CSV (returns Blob)
export const exportCustomersCSV = (params = {}) =>
  req('/export', { params, response: 'blob' });

/* ============================================================
   BRANCHES (child of customer)
   Routes:
     GET    /customer/branch/list?customer_id=...
     POST   /customer/branch/create
     PUT    /customer/branch/update/:id
     DELETE /customer/branch/delete/:id
   ============================================================ */

export const listBranches = (customer_id, opt) =>
  req('/branch/list', { params: { customer_id }, ...(opt || {}) });

export const createBranch = (body, opt) =>
  req('/branch/create', { method: 'POST', body, ...(opt || {}) });

export const updateBranch = (id, body, opt) =>
  req(`/branch/update/${encodeURIComponent(id)}`, { method: 'PUT', body, ...(opt || {}) });

export const deleteBranch = (id, opt) =>
  req(`/branch/delete/${encodeURIComponent(id)}`, { method: 'DELETE', ...(opt || {}) });

/* ============================================================
   SHIPPING LOCATIONS (child of branch)
   Routes:
     GET    /customer/shipping/list?branch_id=...
     POST   /customer/shipping/create
     PUT    /customer/shipping/update/:id
     DELETE /customer/shipping/delete/:id
   ============================================================ */

export const listShipping = (branch_id, opt) =>
  req('/shipping/list', { params: { branch_id }, ...(opt || {}) });

export const createShipping = (body, opt) =>
  req('/shipping/create', { method: 'POST', body, ...(opt || {}) });

export const updateShipping = (id, body, opt) =>
  req(`/shipping/update/${encodeURIComponent(id)}`, { method: 'PUT', body, ...(opt || {}) });

export const deleteShipping = (id, opt) =>
  req(`/shipping/delete/${encodeURIComponent(id)}`, { method: 'DELETE', ...(opt || {}) });

/* ============================================================
   CONTACTS + LINKS
   Routes:
     GET    /customer/contact/list?customer_id=...
     GET    /customer/contact/links?customer_id=...
     POST   /customer/contact/create
     DELETE /customer/contact/delete/:id
     POST   /customer/contact/link        ({ contact_id, branch_id, is_primary? })
     POST   /customer/contact/unlink      ({ contact_id, branch_id })
   ============================================================ */

export const listContacts = (customer_id, opt) =>
  req('/contact/list', { params: { customer_id }, ...(opt || {}) });

export const contactLinks = (customer_id, opt) =>
  req('/contact/links', { params: { customer_id }, ...(opt || {}) });

export const createContact = (body, opt) =>
  req('/contact/create', { method: 'POST', body, ...(opt || {}) });

export const deleteContact = (id, opt) =>
  req(`/contact/delete/${encodeURIComponent(id)}`, { method: 'DELETE', ...(opt || {}) });

export const linkContact = ({ contact_id, branch_id, is_primary = false }, opt) =>
  req('/contact/link', { method: 'POST', body: { contact_id, branch_id, is_primary }, ...(opt || {}) });

export const unlinkContact = ({ contact_id, branch_id }, opt) =>
  req('/contact/unlink', { method: 'POST', body: { contact_id, branch_id }, ...(opt || {}) });

/* ============================================================
   MEDIA (customer logo/photo)
   Routes:
     POST /customer/media/upload      (FormData: file[, customerId])
     GET  /customer/media/<key>       (guarded)
   ============================================================ */

export const uploadCustomerImage = (file, extra = {}) => {
  const fd = new FormData();
  fd.append('file', file);
  Object.entries(extra || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') fd.append(k, v);
  });
  return req('/upload', { base: CUSTOMER_MEDIA, method: 'POST', body: fd });
};

export const customerMediaURL = (keyOrUrl) => {
  if (!keyOrUrl) return '';
  const s = String(keyOrUrl);
  if (s.startsWith('http') || s.startsWith('/customer/media/')) return s;
  return `${CUSTOMER_MEDIA}/${encodeURIComponent(s)}`;
};