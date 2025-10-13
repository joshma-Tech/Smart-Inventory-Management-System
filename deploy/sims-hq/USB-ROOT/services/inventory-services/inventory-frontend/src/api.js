// src/api.js
const proto = window.location.protocol;
const host  = window.location.hostname;

export const API_ROOT        = `${proto}//${host}:40001`;
export const INVENTORY_BASE  = `${API_ROOT}/inventory/location`;
export const INVENTORY_PING  = `${API_ROOT}/inventory/ping`;
export const SUPPLIER_BASE  = `${API_ROOT}/supplier`;
export const PRODUCT_BASE  = `${API_ROOT}/product`;
export const MEDIA_BASE    = `${PRODUCT_BASE}/media`;
export const MANAGEMENT_BASE = `${API_ROOT}/inventory/management`;
export const STATUS_CHANGE_BASE = `${API_ROOT}/inventory/status-change`;
export const MANUAL_ADD_BASE = `${API_ROOT}/inventory/manual-add`;
export const REMOVE_DAMAGED_BASE = `${API_ROOT}/inventory/remove-damaged`;
export const INVENTORY_MEDIA_BASE = `${API_ROOT}/inventory/media`;   
export const RULES_BASE = `${API_ROOT}/inventory/rules`;
export const LEDGER_BASE = `${API_ROOT}/inventory/ledger`;
export const INSIGHTS_BASE = `${API_ROOT}/inventory/insights`;

export const pingInventory = () =>
  fetch(INVENTORY_PING, { credentials: 'include' });

function toQS(params = {}) {
  const pruned = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  );
  const qs = new URLSearchParams(pruned).toString();
  return qs ? `?${qs}` : '';
}

async function req(
  path,
  { base = INVENTORY_BASE, method = 'GET', body, headers, params, signal } = {}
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
  const err = new Error(text || `Request failed: ${res.status}`);
  err.status = res.status;           // <— keep status for UI logic
  throw err;
}

  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json') ? res.json() : null;
}

/* ===== INVENTORY: Locations ===== */
// List: ?parent_id=&type=&active=true|false|all
export const listLocations   = (params = {}, opt) => {
  const isAbortSignal = opt && typeof opt === 'object' && ('aborted' in opt) && typeof opt.addEventListener === 'function';
  const options = isAbortSignal ? { signal: opt } : (opt || {});
  return req(`/`, { params, ...options });
};

export const getLocation     = (id)         => req(`/${id}`);
export const createLocation  = (body)       => req(`/`, { method: 'POST', body });
export const updateLocation  = (id, body)   => req(`/${id}`, { method: 'PUT', body });
export const archiveLocation = (id)         => req(`/${id}`, { method: 'DELETE' });
export const restoreLocation = (id)         => req(`/${id}/restore`, { method: 'POST', body: {} });

export const getTree         = (params={})  => req(`/tree`, { params });
export const getBreadcrumbs  = (id)         => req(`/breadcrumbs/${id}`);
export const checkCodeUnique = (full_code, exclude_id) =>
  req(`/check/code/${encodeURIComponent(full_code)}`, { params: { exclude_id } });

// --- Put-away API base ---
export const PUTAWAY_BASE = `${API_ROOT}/inventory/putaway`;

// tiny helper to accept either AbortSignal or options
const asOpts = (opt) =>
  (opt && typeof opt === 'object' && 'aborted' in opt && typeof opt.addEventListener === 'function')
    ? { signal: opt }
    : (opt || {});

// OPENING: POST /inventory/putaway/opening/commit
export const commitPutawayOpening = ({ entries, idempotency_key }, opt) =>
  req(`/opening/commit`, {
    base: PUTAWAY_BASE,
    method: 'POST',
    body: { entries, idempotency_key },
    ...asOpts(opt),
  });

// RECEIVING: POST /inventory/putaway/receiving/:grn_line_id/commit
export const commitPutawayReceiving = (grn_line_id, payload, opt) =>
  req(`/receiving/${encodeURIComponent(grn_line_id)}/commit`, {
    base: PUTAWAY_BASE,
    method: 'POST',
    body: payload, // { product_id, variant_id?, supplier_id?, user_id?, source:{...}, splits:[...], idempotency_key }
    ...asOpts(opt),
  });

// AUDIT: GET /inventory/putaway/batches?limit=...
export const listPutawayBatches = (params = {}, opt) =>
  req(`/batches`, {
    base: PUTAWAY_BASE,
    params,
    ...asOpts(opt),
  });

// AUDIT: GET /inventory/putaway/batches/:id
export const getPutawayBatch = (id, opt) =>
  req(`/batches/${encodeURIComponent(id)}`, {
    base: PUTAWAY_BASE,
    ...asOpts(opt),
  });

/* ===== PRODUCT (for pickers on Opening page) ===== */
export const listProducts = (params = {}, opt) =>
  req(`/products`, { base: PRODUCT_BASE, params, ...(opt && typeof opt === 'object' && 'aborted' in opt ? { signal: opt } : opt) });

 export const getProduct = (id, opt) =>
   req(`/products/${id}`, { base: PRODUCT_BASE, ...(opt && typeof opt === 'object' && 'aborted' in opt ? { signal: opt } : opt) });

export const listVariants = (productId, opt) =>
  req(`/products/${encodeURIComponent(productId)}/variants`, { base: PRODUCT_BASE, ...(opt && typeof opt === 'object' && 'aborted' in opt ? { signal: opt } : opt) });

/* ===== SUPPLIER (likely for Receiving later; harmless to keep) ===== */
export const listSuppliers = (params = {}, opt) =>
  req(`/list`, { base: SUPPLIER_BASE, params, ...(opt && typeof opt === 'object' && 'aborted' in opt ? { signal: opt } : opt) });

export const getSupplier = (id, opt) =>
  req(`/view/${encodeURIComponent(id)}`, { base: SUPPLIER_BASE, ...(opt && typeof opt === 'object' && 'aborted' in opt ? { signal: opt } : opt) });

export function mediaURL(key) {
  if (!key) return '';
  return `${MEDIA_BASE}/${encodeURI(key)}`;
}

// OPENING: check duplicate (POST /inventory/putaway/opening/check)
export const checkOpeningExists = ({ product_id, variant_id }, opt) =>
  req(`/opening/check`, {
    base: PUTAWAY_BASE,
    method: 'POST',
    body: { product_id, variant_id },
    ...asOpts(opt),
});


/* ===== PURCHASE/GRN (for Receiving UI inside inventory) ===== */
export const GRN_BASE = `${API_ROOT}/purchase/grn`;

export const listReceiving = (params = {}, opt) =>
  req(`/receiving`, { base: GRN_BASE, params, ...asOpts(opt) });

export const getReceiving = (recId, opt) =>
  req(`/receiving/${encodeURIComponent(recId)}`, { base: GRN_BASE, ...asOpts(opt) });

export const moveReceiving = (recId, body = {}, opt) =>
  req(`/receiving/${encodeURIComponent(recId)}/move`, {
    base: GRN_BASE, method: 'POST', body, ...asOpts(opt),
  });

export const updateReceiving = (recId, body = {}, opt) =>
  req(`/receiving/${encodeURIComponent(recId)}`, {
    base: GRN_BASE, method: 'PUT', body, ...asOpts(opt),
  });

export const blockReceiving = (recId, opt) =>
  req(`/receiving/${encodeURIComponent(recId)}/block`, {
    base: GRN_BASE, method: 'POST', body: {}, ...asOpts(opt),
  });

export const unblockReceiving = (recId, opt) =>
  req(`/receiving/${encodeURIComponent(recId)}/unblock`, {
    base: GRN_BASE, method: 'POST', body: {}, ...asOpts(opt),
  });

export const markReceivingDamaged = (recId, body = {}, opt) =>
  req(`/receiving/${encodeURIComponent(recId)}/mark-damaged`, {
    base: GRN_BASE, method: 'POST', body, ...asOpts(opt),
  });

// --- PO header (for supplier/PO # on Receiving list)
 export const PO_BASE = `${API_ROOT}/purchase/purchase-orders`;
export const exportPO = (poId, opt) =>
  req(`/${encodeURIComponent(poId)}/export`, { base: PO_BASE, ...asOpts(opt) });

// --- Product UOMs (for labels)
export const listUoms = (productId, opt) =>
  req(`/products/${encodeURIComponent(productId)}/uoms`, { base: PRODUCT_BASE, ...asOpts(opt) });




// STOCK: GET /inventory/management/stock
export const getStock = (params = {}, opt) =>
  req(`/stock`, { base: MANAGEMENT_BASE, params, ...asOpts(opt) });

// TRANSFER: POST /inventory/management/transfer
export const createTransfer = (body = {}, opt) =>
  req(`/transfer`, { base: MANAGEMENT_BASE, method: 'POST', body, ...asOpts(opt) });

// HISTORY: GET /inventory/management/history
export const getTransferHistory = (params = {}, opt) =>
  req(`/history`, { base: MANAGEMENT_BASE, params, ...asOpts(opt) });

// EXPORT CSV: GET /inventory/management/export  (opens download)
export const exportTransferHistory = (params = {}) => {
  const url = `${MANAGEMENT_BASE}/export${toQS(params)}`;
  window.open(url, '_blank');
};

// MAP (floor→zone→rack→shelf): GET /inventory/management/map
export const getMapHierarchy = (params = {}, opt) =>
  req(`/map`, { base: MANAGEMENT_BASE, params, ...asOpts(opt) });

// STATUS CHANGE: POST /inventory/status-change
export const createStatusChange = (body = {}, opt) =>
  req(``, { base: STATUS_CHANGE_BASE, method: 'POST', body, ...asOpts(opt) });

//optional
{/*export const listStatusChanges   = (params = {}, opt) =>
  req(``,            { base: STATUS_CHANGE_BASE, params, ...asOpts(opt) });

export const updateStatusChange  = (id, body = {}, opt) =>
  req(`/${encodeURIComponent(id)}`, { base: STATUS_CHANGE_BASE, method: 'PUT', body, ...asOpts(opt) });

export const deleteStatusChange  = (id, opt) =>
  req(`/${encodeURIComponent(id)}`, { base: STATUS_CHANGE_BASE, method: 'DELETE', ...asOpts(opt) });

export const exportStatusChangeCSV = (params = {}) => {
  window.open(`${STATUS_CHANGE_BASE}/export${toQS(params)}`, '_blank');
}; */}

export const listManualAdds = (params = {}, opt) =>
  req(``, { base: MANUAL_ADD_BASE, params, ...asOpts(opt) });

export const createManualAdd = (body = {}, opt) =>
  req(``, { base: MANUAL_ADD_BASE, method: 'POST', body, ...asOpts(opt) });
// UPDATE: PUT /inventory/manual-add/:id
export const updateManualAdd = (id, body = {}, opt) =>
  req(`/${encodeURIComponent(id)}`, { base: MANUAL_ADD_BASE, method: 'PUT', body, ...asOpts(opt) });

// DELETE: DELETE /inventory/manual-add/:id
export const deleteManualAdd = (id, opt) =>
  req(`/${encodeURIComponent(id)}`, { base: MANUAL_ADD_BASE, method: 'DELETE', ...asOpts(opt) });

// EXPORT: GET /inventory/manual-add/export
export const exportManualAddCSV = (params = {}) => {
  const url = `${MANUAL_ADD_BASE}/export${toQS(params)}`;
  window.open(url, '_blank');
};

// (Optional) gate Manual Add behind Opening already done
export const ensureOpeningExists = async (product_id, variant_id, opt) => {
  const r = await checkOpeningExists({ product_id, variant_id }, opt);
  return Boolean(r?.exists); // true => Opening done → allow Manual Add
};

// ACTION: remove damaged stock (SCRAP write-off)
// Body: { product_id, variant_id?, location_id, qty_nos, reason, attachment_url, idempotency_key, user_id? }
export const removeDamaged = (body = {}, opt) =>
  req(``, { base: REMOVE_DAMAGED_BASE, method: 'POST', body, ...asOpts(opt) }); 

// Build a canonical /inventory/media/<key> URL (keeps full URLs as-is)
export function inventoryMediaURL(keyOrUrl) {
  if (!keyOrUrl) return '';
  const s = String(keyOrUrl);
  if (s.startsWith('/inventory/media/') || /^https?:\/\//i.test(s)) return s;
  return `${INVENTORY_MEDIA_BASE}/${encodeURI(s)}`;
}

// Upload an inventory attachment (photo/PDF) → returns { ok, key, url }
export const uploadInventoryMedia = (file, { scope, refId } = {}, opt) => {
  const fd = new FormData();
  fd.append('file', file);
  return req(`/upload`, {
    base: INVENTORY_MEDIA_BASE,
    method: 'POST',
    body: fd,                            // FormData → handled by req()
    params: { scope, refId },            // optional tags for your logs
    ...asOpts(opt),
  });
};

// READ: GET /inventory/rules
export const listInventoryRules = (params = {}, opt) =>
  req(``, { base: RULES_BASE, params, ...asOpts(opt) });

// CREATE: POST /inventory/rules
export const createInventoryRule = (body = {}, opt) =>
  req(``, { base: RULES_BASE, method: 'POST', body, ...asOpts(opt) });

// UPDATE: PUT /inventory/rules/:id
export const updateInventoryRule = (id, body = {}, opt) =>
  req(`/${encodeURIComponent(id)}`, { base: RULES_BASE, method: 'PUT', body, ...asOpts(opt) });

// DELETE: DELETE /inventory/rules/:id
export const deleteInventoryRule = (id, opt) =>
  req(`/${encodeURIComponent(id)}`, { base: RULES_BASE, method: 'DELETE', ...asOpts(opt) });

// EXPORT: GET /inventory/rules/export
export const exportInventoryRulesCSV = (params = {}) => {
  window.open(`${RULES_BASE}/export${toQS(params)}`, '_blank');
};

// ---- Dead-stock / effective rule helpers ----

// GET /inventory/rules/resolve?product_id=&variant_id=
// NOTE: to target the product-level rule, pass variant_id as the *string* 'null'
const withVariantParam = (variant_id) =>
  (variant_id === undefined) ? {} : { variant_id: (variant_id === null ? 'null' : variant_id) };

export const resolveInventoryRule = ({ product_id, variant_id }, opt) =>
  req(`/resolve`, {
    base: RULES_BASE,
    params: { product_id, ...withVariantParam(variant_id) },
    ...asOpts(opt),
  });

// POST /inventory/rules/evaluate  { items: [{ product_id, variant_id? }, ...] }
export const evaluateInventoryRules = (items = [], opt) =>
  req(`/evaluate`, {
    base: RULES_BASE,
    method: 'POST',
    body: { items },
    ...asOpts(opt),
  });

export const listLedgerEntries = (params = {}, opt) =>
  req(`/entries`, { base: LEDGER_BASE, params, ...asOpts(opt) });

export const getLedgerStats = (params = {}, opt) =>
  req(`/stats`, { base: LEDGER_BASE, params, ...asOpts(opt) });

export const exportLedgerCSV = (params = {}) =>
  window.open(`${LEDGER_BASE}/export${toQS(params)}`, '_blank');

// GET /inventory/insights/product-insights/topline
export const getToplineInsights = (params = {}, opt) =>
  req(`/product-insights/topline`, { base: INSIGHTS_BASE, params, ...(opt || {}) });

// GET /inventory/insights/products/:product_id/insights?variant_id=
export const getProductInsights = (product_id, variant_id, opt) =>
  req(`/products/${encodeURIComponent(product_id)}/insights`, {
    base: INSIGHTS_BASE,
    params: variant_id ? { variant_id } : {},
    ...(opt || {}),
  });


// SELLABLE: GET /inventory/management/sellable
export const getSellable = (params = {}, opt) =>
  req(`/sellable`, { base: MANAGEMENT_BASE, params, ...asOpts(opt) });

// GET /inventory/insights/products/:product_id/report.pdf?variant_id=
// Returns: { ok, status, contentType, blob }
export const exportProductInsightsPdf = async ({ product_id, variant_id } = {}, opt) => {
  const qs  = toQS(variant_id ? { variant_id } : {});
  const url = `${INSIGHTS_BASE}/products/${encodeURIComponent(product_id)}/report.pdf${qs}`;
  const res = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    ...(opt || {}),
  });
  const contentType = res.headers.get('content-type') || 'application/octet-stream';
  const blob = await res.blob(); // can be PDF or JSON error
  return { ok: res.ok, status: res.status, contentType, blob };
  
};