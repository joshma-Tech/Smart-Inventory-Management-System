// src/api.js
const proto = window.location.protocol;
const host  = window.location.hostname;

// Use same-origin proxy via nginx: /api → API Gateway
export const API_ROOT            = `${proto}//${host}:40001`;

/* ---- Bases ---- */
// Gateway mounts purchase routes under /purchase/*
export const PURCHASE_BASE       = `${API_ROOT}/purchase/purchase-orders`;
export const PURCHASE_MEDIA_BASE = `${API_ROOT}/purchase/media`;  // upload endpoint (gateway)
export const PURCHASE_MEDIA_PO   = `${API_ROOT}/purchase/media-po`; // GET streams
export const PRODUCT_BASE        = `${API_ROOT}/product`;
export const SUPPLIER_BASE       = `${API_ROOT}/supplier`;
export const GRN_BASE = `${API_ROOT}/purchase/grn`;

// Quick connectivity check to the gateway's purchase route
export const pingPurchase = () =>
  fetch(`${API_ROOT}/purchase/ping`, { credentials: 'include' });

function toQS(params = {}) {
  const pruned = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  );
  const qs = new URLSearchParams(pruned).toString();
  return qs ? `?${qs}` : '';
}

async function req(
  path,
  { base = PURCHASE_BASE, method = 'GET', body, headers, params, signal } = {}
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

  if (res.status === 403) {
    let payload = null; try { payload = await res.json(); } catch {}
    const msg = (payload && (payload.error || payload.message)) || 'Access denied';
    const missing = payload?.missing || null;
    try { window.dispatchEvent(new CustomEvent('app:forbidden', { detail: { message: msg, missing } })); } catch {}
    const err = new Error(msg); err.code = 'FORBIDDEN'; err.missing = missing; throw err;
  }

  if (!res.ok) {
    let text = ''; try { text = await res.text(); } catch {}
    throw new Error(text || `Request failed: ${res.status}`);
  }

  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json') ? res.json() : null;
}

/* ========= PURCHASE ========= */
// Header/list
export const listPOs = (params = {}, opt) => {
  // Accept either listPOs(params, { signal }) OR listPOs(params, signal)
  const isAbortSignal =
    opt &&
    typeof opt === 'object' &&
    ('aborted' in opt) &&
    typeof opt.addEventListener === 'function';
  const options = isAbortSignal ? { signal: opt } : (opt || {});
  return req(`/`, { params, ...options });
};
export const getPO         = (id)                 => req(`/${id}`);
export const createPO      = (body)               => req(`/`, { method: 'POST', body });
export const updatePO      = (id, body)           => req(`/${id}`, { method: 'PUT', body });
export const deletePO      = (id)                 => req(`/${id}`, { method: 'DELETE' });
export const confirmPO     = (id)                 => req(`/${id}/confirm`,  { method: 'POST', body: {} });
export const cancelPO      = (id)                 => req(`/${id}/cancel`,   { method: 'POST', body: {} });
export const recomputePO   = (id)                 => req(`/${id}/recompute`,{ method: 'POST', body: {} });
export const exportPOList  = ()                   => req(`/export`);
export const exportPO      = (id)                 => req(`/${id}/export`);

// Lines
export const addLine       = (id, body)           => req(`/${id}/lines`, { method: 'POST', body });
export const updateLine    = (id, lineId, body)   => req(`/${id}/lines/${lineId}`, { method: 'PUT', body });
export const deleteLine    = (id, lineId)         => req(`/${id}/lines/${lineId}`, { method: 'DELETE' });

// Charges
export const addCharge     = (id, body)           => req(`/${id}/charges`, { method: 'POST', body });
export const updateCharge  = (id, chargeId, body) => req(`/${id}/charges/${chargeId}`, { method: 'PUT', body });
export const deleteCharge  = (id, chargeId)       => req(`/${id}/charges/${chargeId}`, { method: 'DELETE' });

// Attachments (DB rows)
export const addAttachment    = (id, formData)    => req(`/${id}/attachments`, { method: 'POST', body: formData });
export const updateAttachment = (id, attId, fd)   => req(`/${id}/attachments/${attId}`, { method: 'PUT', body: fd });
export const deleteAttachment = (id, attId)       => req(`/${id}/attachments/${attId}`, { method: 'DELETE' });

/* ========= PO MEDIA (MinIO via gateway) =========
   POST /purchase/media/upload-po?poNumber=PO-123   -> { ok, key, url }
   GET  /purchase/media-po/<key>                    -> file stream
*/
export async function uploadPoFile(poNumber, file) {
  if (!poNumber) throw new Error('poNumber is required');
  const fd = new FormData();
  fd.append('file', file);
  return req(`/upload-po`, {
    base: PURCHASE_MEDIA_BASE, method: 'POST', body: fd, params: { poNumber }
  });
}
export const poMediaURL = (key) => `${PURCHASE_MEDIA_PO}/${encodeURIComponent(key)}`;

/* ========= SUPPLIER ========= */
// service mounted as /api/supplier → router has '/', '/:id'
// list
export const listSuppliers = (params = {}) => req('/list', { base: SUPPLIER_BASE, params });

// get one
export const getSupplier = (id) => req(`/view/${id}`, { base: SUPPLIER_BASE });

/* ========= PRODUCT ========= */
export const listProducts  = (params = {})       => req(`/products`, { base: PRODUCT_BASE, params });
export const getProduct    = (id)                => req(`/products/${id}`, { base: PRODUCT_BASE });

export const listVariants = (productId) =>
  req(`/products/${productId}/variants`, { base: PRODUCT_BASE });

export const mediaURL = (key) =>
  `${PRODUCT_BASE}/media/${encodeURIComponent(key)}`;


export const listUoms = (productId) =>
  req(`/products/${productId}/uoms`, { base: PRODUCT_BASE });
/* ========= Connectivity check ========= */
export async function checkConnections() {
  const status = { purchase: false, product: false, supplier: false, poMediaPath: false };
  try { await listPOs({ page: 1, size: 1 }); status.purchase = true; } catch {}
  try { await listProducts({ limit: 1 });     status.product  = true; } catch {}
  try { await listSuppliers({ limit: 1 });    status.supplier = true; } catch {}
  try {
    const r = await fetch(`${PURCHASE_MEDIA_PO}/__health__`, { credentials: 'include' });
    status.poMediaPath = r.ok || r.status === 404;
  } catch {}
  return status;
}

/* ========= GRN ========= */

/* ---- Dashboard / Worklist ---- */
export const getGrnMetrics = (params = {}) =>
  req(`/dashboard/metrics`, { base: GRN_BASE, params });

export const getGrnList = (params = {}, opt) => {
  const isAbortSignal =
    opt && typeof opt === 'object' && ('aborted' in opt) && typeof opt.addEventListener === 'function';
  const options = isAbortSignal ? { signal: opt } : (opt || {});
  return req(`/dashboard/list`, { base: GRN_BASE, params, ...options });
};

/* ---- Export ---- */
export const exportGrn = (id) =>
  req(`/export/${id}`, { base: GRN_BASE });

/* ---- Header ---- */
export const grnStart        = (body)     => req(`/start`, { base: GRN_BASE, method: 'POST', body });
export const getGrn          = (id)       => req(`/${id}`, { base: GRN_BASE });
export const updateGrnHeader = (id, body) => req(`/${id}/header`, { base: GRN_BASE, method: 'PUT', body });
export const grnAttach       = (id, body) => req(`/${id}/attach`, { base: GRN_BASE, method: 'POST', body });
export const grnFinalize     = (id)       => req(`/${id}/finalize`, { base: GRN_BASE, method: 'POST', body: {} });
export const grnCancel       = (id)       => req(`/${id}/cancel`, { base: GRN_BASE, method: 'POST', body: {} });

/* ---- Lines (Box D) ---- */
export const listGrnLines    = (id)                 => req(`/${id}/lines`, { base: GRN_BASE });
//export const addGrnLine      = (id, body)           => req(`/${id}/lines`, { base: GRN_BASE, method: 'POST', body });
//export const updateGrnLine   = (id, lineId, body)   => req(`/${id}/lines/${lineId}`, { base: GRN_BASE, method: 'PUT', body });
export const deleteGrnLine   = (id, lineId)         => req(`/${id}/lines/${lineId}`, { base: GRN_BASE, method: 'DELETE' });

// 1) Keep listGrnLines (as-is) but add a friendly alias that unwraps:
export const getGrnLines = (id) =>
  req(`/${id}/lines`, { base: GRN_BASE }).then(r => r?.data ?? r);

// 2) Make add/update return the line object directly (unwrap {data}):
export const addGrnLine = (grnId, body) =>
  fetch(`${GRN_BASE}/${grnId}/lines`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).then(r => r.json());

export const updateGrnLine = (id, lineId, body) =>
  req(`/${id}/lines/${lineId}`, { base: GRN_BASE, method: 'PUT', body })
    .then(r => r?.data ?? r);


/* ---- Receiving (quarantine stock) ---- */
export const listReceiving      = (params = {})            => req(`/receiving`, { base: GRN_BASE, params });
export const getReceiving       = (recId)                  => req(`/receiving/${recId}`, { base: GRN_BASE });
export const updateReceiving    = (recId, body)            => req(`/receiving/${recId}`, { base: GRN_BASE, method: 'PUT', body });
export const createFromGrn      = (grnId, body = {})       => req(`/${grnId}/receiving/create-from-grn`, { base: GRN_BASE, method: 'POST', body });

export const blockReceiving     = (recId)                  => req(`/receiving/${recId}/block`, { base: GRN_BASE, method: 'POST', body: {} });
export const unblockReceiving   = (recId)                  => req(`/receiving/${recId}/unblock`, { base: GRN_BASE, method: 'POST', body: {} });
export const markReceivingDamaged = (recId, body = {})     => req(`/receiving/${recId}/mark-damaged`, { base: GRN_BASE, method: 'POST', body });
export const moveReceiving      = (recId, body)            => req(`/receiving/${recId}/move`, { base: GRN_BASE, method: 'POST', body });

