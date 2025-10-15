// services/sales-services/sales-frontend/src/api.js

/* ============================================================
   Base URLs
   - Talks to the API Gateway on :40001
   - Allow override at runtime via window.__API_ROOT__
   ============================================================ */
const host = window.location.hostname;
const DEV_GATEWAY = `http://${host}:40001`;
export const API_ROOT = window.__API_ROOT__ || DEV_GATEWAY;

/* ---------- SALES ---------- */
export const SALES_PING  = `${API_ROOT}/sales/ping`;
export const SALES_BASE  = `${API_ROOT}/sales/sales-bills`;

/* ---------- PURCHASE / GRN ---------- */
export const PURCHASE_BASE        = `${API_ROOT}/purchase/purchase-orders`;
export const PURCHASE_MEDIA_BASE  = `${API_ROOT}/purchase/media`;
export const PURCHASE_MEDIA_PO    = `${API_ROOT}/purchase/media-po`;
export const GRN_BASE             = `${API_ROOT}/purchase/grn`;

/* ---------- PRODUCT / SUPPLIER ---------- */
export const PRODUCT_BASE         = `${API_ROOT}/product`;
export const PRODUCT_MEDIA_BASE   = `${PRODUCT_BASE}/media`;
export const SUPPLIER_BASE        = `${API_ROOT}/supplier`;
// Product
export const getProductCount = (params = {}, opt) =>
  req(`/products/count`, { base: PRODUCT_BASE, params, ...asOpts(opt) });

/* ---------- INVENTORY ---------- */
export const INVENTORY_LOCATION_BASE  = `${API_ROOT}/inventory/location`;
export const INVENTORY_PING           = `${API_ROOT}/inventory/ping`;
export const PUTAWAY_BASE             = `${API_ROOT}/inventory/putaway`;
export const MANAGEMENT_BASE          = `${API_ROOT}/inventory/management`;
export const STATUS_CHANGE_BASE       = `${API_ROOT}/inventory/status-change`;
export const MANUAL_ADD_BASE          = `${API_ROOT}/inventory/manual-add`;
export const REMOVE_DAMAGED_BASE      = `${API_ROOT}/inventory/remove-damaged`;
export const INVENTORY_MEDIA_BASE     = `${API_ROOT}/inventory/media`;
export const RULES_BASE               = `${API_ROOT}/inventory/rules`;
export const LEDGER_BASE              = `${API_ROOT}/inventory/ledger`;
export const INSIGHTS_BASE            = `${API_ROOT}/inventory/insights`;

/* ---------- SETTINGS / COMPANY ---------- */
export const SETTINGS_BASE        = `${API_ROOT}/settings/company`;
export const SETTINGS_PING        = `${API_ROOT}/settings/company/ping`;
export const SETTINGS_MEDIA_BASE  = `${API_ROOT}/settings/media-logo`;

/* ---------- CUSTOMER ---------- */
export const CUSTOMER_BASE        = `${API_ROOT}/customer`;
export const CUSTOMER_MEDIA       = `${API_ROOT}/customer/media`;
export const CUSTOMER_PING        = `${API_ROOT}/customer/ping`;
export const getCustomerCount = (params = {}, opt) =>
  req(`/count`, { base: CUSTOMER_BASE, params, ...asOpts(opt) });
/* ============================================================
   Helpers
   ============================================================ */
function toQS(params = {}) {
  const pruned = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  );
  const qs = new URLSearchParams(pruned).toString();
  return qs ? `?${qs}` : '';
}

// Accept either AbortSignal or { signal, ... }
const asOpts = (opt) =>
  (opt && typeof opt === 'object' && 'aborted' in opt && typeof opt.addEventListener === 'function')
    ? { signal: opt }
    : (opt || {});

/**
 * Generic request wrapper
 *   path: "/foo"
 *   { base, method, body, headers, params, signal, response: 'json'|'blob'|'text' }
 */
async function req(
  path,
  { base, method = 'GET', body, headers, params, signal, response = 'json' } = {}
) {
  if (!base) throw new Error(`Missing 'base' for req(${path})`);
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
    const msg = (payload?.error || payload?.message || 'Access denied');
    const missing = payload?.missing || null;
    try { window.dispatchEvent(new CustomEvent('app:forbidden', { detail: { message: msg, missing } })); } catch {}
    const err = new Error(msg); err.code = 'FORBIDDEN'; err.missing = missing; throw err;
  }

  if (!res.ok) {
    let text = ''; try { text = await res.text(); } catch {}
    const err = new Error(text || `Request failed: ${res.status}`);
    err.status = res.status;
    throw err;
  }

  if (response === 'blob') return res.blob();
  if (response === 'text') return res.text();

  const ct = res.headers.get('content-type') || '';
  if (!ct) return null;
  return ct.includes('application/json') ? res.json() : null;
}

/* ============================================================
   SALES (Bills) — gateway:/sales/sales-bills → backend:/sales
   ============================================================ */
export const pingSales = () => fetch(SALES_PING, { credentials: 'include' });

// LIST
export const listSalesBills = (params = {}, opt) =>
  req('/', { base: SALES_BASE, params, ...asOpts(opt) });

// CREATE
export const createSalesBill = (body, opt) =>
  req('/', { base: SALES_BASE, method: 'POST', body, ...asOpts(opt) });

// GET ONE
export const getSalesBill = (id, opt) =>
  req(`/${encodeURIComponent(id)}`, { base: SALES_BASE, ...asOpts(opt) });

// UPDATE
export const updateSalesBill = (id, body, opt) =>
  req(`/${encodeURIComponent(id)}`, { base: SALES_BASE, method: 'PUT', body, ...asOpts(opt) });

// DELETE
export const deleteSalesBill = (id, opt) =>
  req(`/${encodeURIComponent(id)}`, { base: SALES_BASE, method: 'DELETE', ...asOpts(opt) });

// ACTIONS
export const recomputeSalesBill = (id, body = {}, opt) =>
  req(`/${encodeURIComponent(id)}/recompute`, { base: SALES_BASE, method: 'POST', body, ...asOpts(opt) });

export const getSalesTaxBreakup = (id, opt) =>
  req(`/${encodeURIComponent(id)}/tax-breakup`, { base: SALES_BASE, ...asOpts(opt) });

// LINES
export const addSalesLine = (id, body, opt) =>
  req(`/${encodeURIComponent(id)}/lines`, { base: SALES_BASE, method: 'POST', body, ...asOpts(opt) });

export const updateSalesLine = (id, lineId, body, opt) =>
  req(`/${encodeURIComponent(id)}/lines/${encodeURIComponent(lineId)}`, { base: SALES_BASE, method: 'PUT', body, ...asOpts(opt) });

export const deleteSalesLine = (id, lineId, opt) =>
  req(`/${encodeURIComponent(id)}/lines/${encodeURIComponent(lineId)}`, { base: SALES_BASE, method: 'DELETE', ...asOpts(opt) });

// CHARGES
export const addSalesCharge = (id, body, opt) =>
  req(`/${encodeURIComponent(id)}/charges`, { base: SALES_BASE, method: 'POST', body, ...asOpts(opt) });

export const updateSalesCharge = (id, chargeId, body, opt) =>
  req(`/${encodeURIComponent(id)}/charges/${encodeURIComponent(chargeId)}`, { base: SALES_BASE, method: 'PUT', body, ...asOpts(opt) });

export const deleteSalesCharge = (id, chargeId, opt) =>
  req(`/${encodeURIComponent(id)}/charges/${encodeURIComponent(chargeId)}`, { base: SALES_BASE, method: 'DELETE', ...asOpts(opt) });

// RECEIPTS (payments)
export const addSalesReceipt = (id, body, opt) =>
  req(`/${encodeURIComponent(id)}/receipts`, { base: SALES_BASE, method: 'POST', body, ...asOpts(opt) });

export const deleteSalesReceipt = (id, rid, opt) =>
  req(`/${encodeURIComponent(id)}/receipts/${encodeURIComponent(rid)}`, { base: SALES_BASE, method: 'DELETE', ...asOpts(opt) });

// EXPORTS
export const exportSalesList = (params = {}) => {
  const url = `${SALES_BASE}/export${toQS(params)}`;
  window.open(url, '_blank');
};
export const exportSalesBill = (id) => {
  const url = `${SALES_BASE}/${encodeURIComponent(id)}/export`;
  window.open(url, '_blank');
};
// LIST child resources
export const listSalesLines = (id, opt) =>
  req(`/${encodeURIComponent(id)}/lines`, { base: SALES_BASE, ...asOpts(opt) });

export const listSalesCharges = (id, opt) =>
  req(`/${encodeURIComponent(id)}/charges`, { base: SALES_BASE, ...asOpts(opt) });

export const listSalesReceipts = (id, opt) =>
  req(`/${encodeURIComponent(id)}/receipts`, { base: SALES_BASE, ...asOpts(opt) });


/* ============================================================
   PURCHASE / GRN
   ============================================================ */
export const pingPurchase = () =>
  fetch(`${API_ROOT}/purchase/ping`, { credentials: 'include' });

// PO header/list
export const listPOs        = (params = {}, opt) => req(`/`, { base: PURCHASE_BASE, params, ...asOpts(opt) });
export const getPO          = (id, opt)          => req(`/${encodeURIComponent(id)}`, { base: PURCHASE_BASE, ...asOpts(opt) });
export const createPO       = (body, opt)        => req(`/`, { base: PURCHASE_BASE, method: 'POST', body, ...asOpts(opt) });
export const updatePO       = (id, body, opt)    => req(`/${encodeURIComponent(id)}`, { base: PURCHASE_BASE, method: 'PUT', body, ...asOpts(opt) });
export const deletePO       = (id, opt)          => req(`/${encodeURIComponent(id)}`, { base: PURCHASE_BASE, method: 'DELETE', ...asOpts(opt) });
export const confirmPO      = (id, opt)          => req(`/${encodeURIComponent(id)}/confirm`,  { base: PURCHASE_BASE, method: 'POST', body: {}, ...asOpts(opt) });
export const cancelPO       = (id, opt)          => req(`/${encodeURIComponent(id)}/cancel`,   { base: PURCHASE_BASE, method: 'POST', body: {}, ...asOpts(opt) });
export const recomputePO    = (id, opt)          => req(`/${encodeURIComponent(id)}/recompute`,{ base: PURCHASE_BASE, method: 'POST', body: {}, ...asOpts(opt) });
export const exportPOList   = (params = {})      => window.open(`${PURCHASE_BASE}/export${toQS(params)}`, '_blank');
export const exportPO       = (id)               => window.open(`${PURCHASE_BASE}/${encodeURIComponent(id)}/export`, '_blank');

// PO media (MinIO via gateway)
export async function uploadPoFile(poNumber, file) {
  if (!poNumber) throw new Error('poNumber is required');
  const fd = new FormData();
  fd.append('file', file);
  return req(`/upload-po`, { base: PURCHASE_MEDIA_BASE, method: 'POST', body: fd, params: { poNumber } });
}
export const poMediaURL = (key) => `${PURCHASE_MEDIA_PO}/${encodeURIComponent(key)}`;

export const getPoConfirmedMetrics = (params = {}, opt) =>
  req(`/metrics/confirmed`, { base: PURCHASE_BASE, params, ...asOpts(opt) });

export const getPoConfirmedSeries = (params = {}, opt) =>
  req(`/series/confirmed`, { base: PURCHASE_BASE, params, ...asOpts(opt) });

/* ---------- GRN ---------- */
export const getGrnMetrics     = (params = {}, opt) => req(`/dashboard/metrics`, { base: GRN_BASE, params, ...asOpts(opt) });
export const getGrnList        = (params = {}, opt) => req(`/dashboard/list`,    { base: GRN_BASE, params, ...asOpts(opt) });
export const exportGrn         = (id)                => window.open(`${GRN_BASE}/export/${encodeURIComponent(id)}`, '_blank');

export const grnStart          = (body, opt)         => req(`/start`,     { base: GRN_BASE, method: 'POST', body, ...asOpts(opt) });
export const getGrn            = (id, opt)           => req(`/${encodeURIComponent(id)}`, { base: GRN_BASE, ...asOpts(opt) });
export const updateGrnHeader   = (id, body, opt)     => req(`/${encodeURIComponent(id)}/header`, { base: GRN_BASE, method: 'PUT', body, ...asOpts(opt) });
export const grnAttach         = (id, body, opt)     => req(`/${encodeURIComponent(id)}/attach`, { base: GRN_BASE, method: 'POST', body, ...asOpts(opt) });
export const grnFinalize       = (id, opt)           => req(`/${encodeURIComponent(id)}/finalize`, { base: GRN_BASE, method: 'POST', body: {}, ...asOpts(opt) });
export const grnCancel         = (id, opt)           => req(`/${encodeURIComponent(id)}/cancel`,   { base: GRN_BASE, method: 'POST', body: {}, ...asOpts(opt) });

export const listGrnLines      = (id, opt)           => req(`/${encodeURIComponent(id)}/lines`, { base: GRN_BASE, ...asOpts(opt) });
export const addGrnLine        = (id, body)          => fetch(`${GRN_BASE}/${encodeURIComponent(id)}/lines`, {
  method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
}).then(r => r.json());
export const updateGrnLine     = (id, lineId, body, opt) => req(`/${encodeURIComponent(id)}/lines/${encodeURIComponent(lineId)}`, { base: GRN_BASE, method: 'PUT', body, ...asOpts(opt) });
export const deleteGrnLine     = (id, lineId, opt)  => req(`/${encodeURIComponent(id)}/lines/${encodeURIComponent(lineId)}`, { base: GRN_BASE, method: 'DELETE', ...asOpts(opt) });

export const listReceiving     = (params = {}, opt)  => req(`/receiving`, { base: GRN_BASE, params, ...asOpts(opt) });
export const getReceiving      = (recId, opt)        => req(`/receiving/${encodeURIComponent(recId)}`, { base: GRN_BASE, ...asOpts(opt) });
export const updateReceiving   = (recId, body, opt)  => req(`/receiving/${encodeURIComponent(recId)}`, { base: GRN_BASE, method: 'PUT', body, ...asOpts(opt) });
export const createFromGrn     = (grnId, body = {}, opt) => req(`/${encodeURIComponent(grnId)}/receiving/create-from-grn`, { base: GRN_BASE, method: 'POST', body, ...asOpts(opt) });
export const blockReceiving    = (recId, opt)        => req(`/receiving/${encodeURIComponent(recId)}/block`, { base: GRN_BASE, method: 'POST', body: {}, ...asOpts(opt) });
export const unblockReceiving  = (recId, opt)        => req(`/receiving/${encodeURIComponent(recId)}/unblock`, { base: GRN_BASE, method: 'POST', body: {}, ...asOpts(opt) });
export const markReceivingDamaged = (recId, body = {}, opt) =>
  req(`/receiving/${encodeURIComponent(recId)}/mark-damaged`, { base: GRN_BASE, method: 'POST', body, ...asOpts(opt) });
export const moveReceiving     = (recId, body, opt)  => req(`/receiving/${encodeURIComponent(recId)}/move`, { base: GRN_BASE, method: 'POST', body, ...asOpts(opt) });

export const getGrnReceivedMetrics = (params = {}, opt) =>
  req(`/metrics/received`, { base: GRN_BASE, params, ...asOpts(opt) });

export const getGrnReceivedSeries = (params = {}, opt) =>
  req(`/series/received`, { base: GRN_BASE, params, ...asOpts(opt) });

/* ============================================================
   PRODUCT + SUPPLIER
   ============================================================ */
// Products
export const listProducts    = (params = {}, opt) => req(`/products`, { base: PRODUCT_BASE, params, ...asOpts(opt) });
export const getProduct      = (id, opt)          => req(`/products/${encodeURIComponent(id)}`, { base: PRODUCT_BASE, ...asOpts(opt) });
export const createProduct   = (data, opt)        => req(`/products`, { base: PRODUCT_BASE, method: 'POST', body: data, ...asOpts(opt) });
export const updateProduct   = (id, data, opt)    => req(`/products/${encodeURIComponent(id)}`, { base: PRODUCT_BASE, method: 'PUT', body: data, ...asOpts(opt) });
export const deleteProduct   = (id, opt)          => req(`/products/${encodeURIComponent(id)}`, { base: PRODUCT_BASE, method: 'DELETE', ...asOpts(opt) });
export const publishProduct  = (id, opt)          => req(`/products/${encodeURIComponent(id)}/publish`, { base: PRODUCT_BASE, method: 'POST', body: {}, ...asOpts(opt) });

export const listVariants    = (productId, opt)   => req(`/products/${encodeURIComponent(productId)}/variants`, { base: PRODUCT_BASE, ...asOpts(opt) });
export const createVariant   = (payload, opt)     => req(`/variants`, { base: PRODUCT_BASE, method: 'POST', body: payload, ...asOpts(opt) });
export const updateVariant   = (variantId, data, opt) =>
  req(`/variants/${encodeURIComponent(variantId)}`, { base: PRODUCT_BASE, method: 'PUT', body: data, ...asOpts(opt) });
export const toggleVariant   = (variantId, is_active, opt) =>
  req(`/variants/${encodeURIComponent(variantId)}/active`, { base: PRODUCT_BASE, method: 'PUT', body: { is_active }, ...asOpts(opt) });
export const deleteVariant   = (variantId, opt)   => req(`/variants/${encodeURIComponent(variantId)}`, { base: PRODUCT_BASE, method: 'DELETE', ...asOpts(opt) });

// UOMs / Pricebook / HSN
export const listUoms        = (productId, opt)   => req(`/products/${encodeURIComponent(productId)}/uoms`, { base: PRODUCT_BASE, ...asOpts(opt) });
export const getPricebook    = (productId, opt)   => req(`/products/${encodeURIComponent(productId)}/pricebook`, { base: PRODUCT_BASE, ...asOpts(opt) });
export const updatePricebook = (productId, data, opt) =>
  req(`/products/${encodeURIComponent(productId)}/pricebook`, { base: PRODUCT_BASE, method: 'PUT', body: data, ...asOpts(opt) });

export const listHSN         = (q, opt) => req(`/hsn-gst${q ? `?${new URLSearchParams({ q }).toString()}` : ''}`, { base: PRODUCT_BASE, ...asOpts(opt) });
export const getHSN          = (hsn, opt) => req(`/hsn-gst/${encodeURIComponent(hsn)}`, { base: PRODUCT_BASE, ...asOpts(opt) });
export const createHSN       = (data, opt) => req(`/hsn-gst`, { base: PRODUCT_BASE, method: 'POST', body: data, ...asOpts(opt) });
export const updateHSN       = (hsn, data, opt) => req(`/hsn-gst/${encodeURIComponent(hsn)}`, { base: PRODUCT_BASE, method: 'PUT', body: data, ...asOpts(opt) });
export const deleteHSNSchedule = (hsn, effective_from, opt) =>
  req(`/hsn-gst/${encodeURIComponent(hsn)}?${new URLSearchParams({ effective_from }).toString()}`, { base: PRODUCT_BASE, method: 'DELETE', ...asOpts(opt) });

// Catalogs / Colors
export const listCategories  = (opt) => req(`/categories`, { base: PRODUCT_BASE, ...asOpts(opt) });
export const listDepartments = (opt) => req(`/departments`, { base: PRODUCT_BASE, ...asOpts(opt) });
export const listColors      = (params = {}, opt) => req(`/colors`, { base: PRODUCT_BASE, params, ...asOpts(opt) });
export const createColor     = (data, opt) => req(`/colors`, { base: PRODUCT_BASE, method: 'POST', body: data, ...asOpts(opt) });

// Product Media
export async function uploadProductImage(file) {
  const fd = new FormData();
  fd.append('file', file);
  return req(`/upload`, { base: PRODUCT_MEDIA_BASE, method: 'POST', body: fd });
}
export function productMediaURL(key) {
  return `${PRODUCT_MEDIA_BASE}/${encodeURI(key)}`;
}

// Supplier
export const listSuppliers   = (params = {}, opt) => req(`/list`, { base: SUPPLIER_BASE, params, ...asOpts(opt) });
export const getSupplier     = (id, opt)          => req(`/view/${encodeURIComponent(id)}`, { base: SUPPLIER_BASE, ...asOpts(opt) });

// Product ↔ Supplier links
export const getProductSuppliers = (productId, opt) =>
  req(`/products/${encodeURIComponent(productId)}/suppliers`, { base: PRODUCT_BASE, ...asOpts(opt) });
export const linkProductSupplier = (productId, payload, opt) =>
  req(`/products/${encodeURIComponent(productId)}/suppliers`, { base: PRODUCT_BASE, method: 'POST', body: payload, ...asOpts(opt) });
export const setPrimarySupplier  = (productId, supplierId, opt) =>
  req(`/products/${encodeURIComponent(productId)}/suppliers/${encodeURIComponent(supplierId)}/primary`, { base: PRODUCT_BASE, method: 'POST', body: {}, ...asOpts(opt) });
export const unlinkProductSupplier = (productId, supplierId, opt) =>
  req(`/products/${encodeURIComponent(productId)}/suppliers/${encodeURIComponent(supplierId)}`, { base: PRODUCT_BASE, method: 'DELETE', ...asOpts(opt) });
export const getSupplierCount = (params = {}, opt) =>
  req(`/count`, { base: SUPPLIER_BASE, params, ...asOpts(opt) });

/* ============================================================
   INVENTORY
   ============================================================ */
export const pingInventory = () =>
  fetch(INVENTORY_PING, { credentials: 'include' });

/* ---- Locations ---- */
export const listLocations     = (params = {}, opt) => req(`/`, { base: INVENTORY_LOCATION_BASE, params, ...asOpts(opt) });
export const getLocation       = (id, opt)          => req(`/${encodeURIComponent(id)}`, { base: INVENTORY_LOCATION_BASE, ...asOpts(opt) });
export const createLocation    = (body, opt)        => req(`/`, { base: INVENTORY_LOCATION_BASE, method: 'POST', body, ...asOpts(opt) });
export const updateLocation    = (id, body, opt)    => req(`/${encodeURIComponent(id)}`, { base: INVENTORY_LOCATION_BASE, method: 'PUT', body, ...asOpts(opt) });
export const archiveLocation   = (id, opt)          => req(`/${encodeURIComponent(id)}`, { base: INVENTORY_LOCATION_BASE, method: 'DELETE', ...asOpts(opt) });
export const restoreLocation   = (id, opt)          => req(`/${encodeURIComponent(id)}/restore`, { base: INVENTORY_LOCATION_BASE, method: 'POST', body: {}, ...asOpts(opt) });
export const getTree           = (params = {}, opt) => req(`/tree`, { base: INVENTORY_LOCATION_BASE, params, ...asOpts(opt) });
export const getBreadcrumbs    = (id, opt)          => req(`/breadcrumbs/${encodeURIComponent(id)}`, { base: INVENTORY_LOCATION_BASE, ...asOpts(opt) });
export const checkCodeUnique   = (full_code, exclude_id, opt) =>
  req(`/check/code/${encodeURIComponent(full_code)}`, { base: INVENTORY_LOCATION_BASE, params: { exclude_id }, ...asOpts(opt) });
// SELLABLE: GET /inventory/management/sellable
export const getSellable = (params = {}, opt) =>
  req(`/sellable`, { base: MANAGEMENT_BASE, params, ...asOpts(opt) });

/* ---- Put-away ---- */
export const commitPutawayOpening = ({ entries, idempotency_key }, opt) =>
  req(`/opening/commit`, { base: PUTAWAY_BASE, method: 'POST', body: { entries, idempotency_key }, ...asOpts(opt) });

export const commitPutawayReceiving = (grn_line_id, payload, opt) =>
  req(`/receiving/${encodeURIComponent(grn_line_id)}/commit`, { base: PUTAWAY_BASE, method: 'POST', body: payload, ...asOpts(opt) });

export const listPutawayBatches = (params = {}, opt) =>
  req(`/batches`, { base: PUTAWAY_BASE, params, ...asOpts(opt) });

export const getPutawayBatch = (id, opt) =>
  req(`/batches/${encodeURIComponent(id)}`, { base: PUTAWAY_BASE, ...asOpts(opt) });

/* ---- Management ---- */
export const getStock = (params = {}, opt) =>
  req(`/stock`, { base: MANAGEMENT_BASE, params, ...asOpts(opt) });

export const createTransfer = (body = {}, opt) =>
  req(`/transfer`, { base: MANAGEMENT_BASE, method: 'POST', body, ...asOpts(opt) });

export const getTransferHistory = (params = {}, opt) =>
  req(`/history`, { base: MANAGEMENT_BASE, params, ...asOpts(opt) });

export const exportTransferHistory = (params = {}) =>
  window.open(`${MANAGEMENT_BASE}/export${toQS(params)}`, '_blank');

export const getMapHierarchy = (params = {}, opt) =>
  req(`/map`, { base: MANAGEMENT_BASE, params, ...asOpts(opt) });

// --- Inventory › Sales Fulfillment ---
export const fulfillSale = (body = {}, opt) =>
  req(`/sales/fulfill`, {
    base: MANAGEMENT_BASE,          // -> /inventory/management/sales/fulfill
    method: 'POST',
    body, 
    ...asOpts(opt)
  });

export const getSalesPaidMetrics = (params = {}, opt) =>
   req(`/metrics/paid`, { base: SALES_BASE, params, ...asOpts(opt) });

/* ---- Status change / Manual add / Remove damaged ---- */
export const createStatusChange = (body = {}, opt) =>
  req(``, { base: STATUS_CHANGE_BASE, method: 'POST', body, ...asOpts(opt) });

export const listManualAdds = (params = {}, opt) =>
  req(``, { base: MANUAL_ADD_BASE, params, ...asOpts(opt) });

export const createManualAdd = (body = {}, opt) =>
  req(``, { base: MANUAL_ADD_BASE, method: 'POST', body, ...asOpts(opt) });

export const updateManualAdd = (id, body = {}, opt) =>
  req(`/${encodeURIComponent(id)}`, { base: MANUAL_ADD_BASE, method: 'PUT', body, ...asOpts(opt) });

export const deleteManualAdd = (id, opt) =>
  req(`/${encodeURIComponent(id)}`, { base: MANUAL_ADD_BASE, method: 'DELETE', ...asOpts(opt) });

export const exportManualAddCSV = (params = {}) =>
  window.open(`${MANUAL_ADD_BASE}/export${toQS(params)}`, '_blank');

export const removeDamaged = (body = {}, opt) =>
  req(``, { base: REMOVE_DAMAGED_BASE, method: 'POST', body, ...asOpts(opt) });

/* ---- Inventory Media ---- */
export function inventoryMediaURL(keyOrUrl) {
  if (!keyOrUrl) return '';
  const s = String(keyOrUrl);
  if (s.startsWith('/inventory/media/') || /^https?:\/\//i.test(s)) return s;
  return `${INVENTORY_MEDIA_BASE}/${encodeURI(s)}`;
}
export const uploadInventoryMedia = (file, { scope, refId } = {}, opt) => {
  const fd = new FormData();
  fd.append('file', file);
  return req(`/upload`, { base: INVENTORY_MEDIA_BASE, method: 'POST', body: fd, params: { scope, refId }, ...asOpts(opt) });
};
// Warehouse-level totals: FLOOR / ZONE / RACK / SHELF
export const getWarehouseStats = (opt) =>
  req(`/stats`, { base: INVENTORY_LOCATION_BASE, ...asOpts(opt) });


/* ---- Rules / Ledger / Insights ---- */
export const listInventoryRules = (params = {}, opt) =>
  req(``, { base: RULES_BASE, params, ...asOpts(opt) });
export const createInventoryRule = (body = {}, opt) =>
  req(``, { base: RULES_BASE, method: 'POST', body, ...asOpts(opt) });
export const updateInventoryRule = (id, body = {}, opt) =>
  req(`/${encodeURIComponent(id)}`, { base: RULES_BASE, method: 'PUT', body, ...asOpts(opt) });
export const deleteInventoryRule = (id, opt) =>
  req(`/${encodeURIComponent(id)}`, { base: RULES_BASE, method: 'DELETE', ...asOpts(opt) });
export const exportInventoryRulesCSV = (params = {}) =>
  window.open(`${RULES_BASE}/export${toQS(params)}`, '_blank');
/* 👉 Alerts (read-only) */
export const getMinStockAlerts = (params = {}, opt) =>
  req(`/alerts/min`,  { base: RULES_BASE, params: { limit: 5, ...params }, ...asOpts(opt) });

export const getDeadStockAlerts = (params = {}, opt) =>
  req(`/alerts/dead`, { base: RULES_BASE, params: { limit: 5, ...params }, ...asOpts(opt) });
const withVariantParam = (variant_id) =>
  (variant_id === undefined) ? {} : { variant_id: (variant_id === null ? 'null' : variant_id) };

export const resolveInventoryRule = ({ product_id, variant_id }, opt) =>
  req(`/resolve`, { base: RULES_BASE, params: { product_id, ...withVariantParam(variant_id) }, ...asOpts(opt) });

export const evaluateInventoryRules = (items = [], opt) =>
  req(`/evaluate`, { base: RULES_BASE, method: 'POST', body: { items }, ...asOpts(opt) });

export const listLedgerEntries = (params = {}, opt) =>
  req(`/entries`, { base: LEDGER_BASE, params, ...asOpts(opt) });
export const getLedgerStats = (params = {}, opt) =>
  req(`/stats`, { base: LEDGER_BASE, params, ...asOpts(opt) });
export const exportLedgerCSV = (params = {}) =>
  window.open(`${LEDGER_BASE}/export${toQS(params)}`, '_blank');

export const getToplineInsights = (params = {}, opt) =>
  req(`/product-insights/topline`, { base: INSIGHTS_BASE, params, ...asOpts(opt) });
export const getProductInsights = (product_id, variant_id, opt) =>
  req(`/products/${encodeURIComponent(product_id)}/insights`, { base: INSIGHTS_BASE, params: variant_id ? { variant_id } : {}, ...asOpts(opt) });
export const exportProductInsightsPdf = async ({ product_id, variant_id } = {}, opt) => {
  const url = `${INSIGHTS_BASE}/products/${encodeURIComponent(product_id)}/report.pdf${toQS(variant_id ? { variant_id } : {})}`;
  const res = await fetch(url, { method: 'GET', credentials: 'include', ...(opt || {}) });
  const contentType = res.headers.get('content-type') || 'application/octet-stream';
  const blob = await res.blob();
  return { ok: res.ok, status: res.status, contentType, blob };
};

/* ============================================================
   SETTINGS / COMPANY
   ============================================================ */
export const pingSettings = () =>
  fetch(SETTINGS_PING, { credentials: 'include' });

export const listCompanies = (params = {}, opt) =>
  req(`/list`, { base: SETTINGS_BASE, params, ...asOpts(opt) });
export const getCompany = (id, opt) =>
  req(`/view/${encodeURIComponent(id)}`, { base: SETTINGS_BASE, ...asOpts(opt) });
export const createCompany = (body, opt) =>
  req(`/create`, { base: SETTINGS_BASE, method: 'POST', body, ...asOpts(opt) });
export const updateCompany = (id, body, opt) =>
  req(`/update/${encodeURIComponent(id)}`, { base: SETTINGS_BASE, method: 'PUT', body, ...asOpts(opt) });
export const deleteCompany = (id, opt) =>
  req(`/delete/${encodeURIComponent(id)}`, { base: SETTINGS_BASE, method: 'DELETE', ...asOpts(opt) });
export const exportCompaniesCSV = (params = {}) =>
  window.open(`${SETTINGS_BASE}/export${toQS(params)}`, '_blank');

export const uploadCompanyLogo = (file, { companyId } = {}) => {
  const fd = new FormData();
  fd.append('file', file);
  if (companyId) fd.append('companyId', companyId);
  return req(`/upload`, { base: SETTINGS_MEDIA_BASE, method: 'POST', body: fd });
};
export const companyLogoURL = (keyOrUrl) => {
  if (!keyOrUrl) return '';
  const s = String(keyOrUrl);
  if (s.startsWith('http') || s.startsWith('/settings/media-logo/')) return s;
  return `${SETTINGS_MEDIA_BASE}/${encodeURIComponent(s)}`;
};

/* ============================================================
   CUSTOMER
   ============================================================ */
export const pingCustomer = () =>
  fetch(CUSTOMER_PING, { credentials: 'include' });

export const listCustomers = (params = {}, opt) =>
  req(`/list`, { base: CUSTOMER_BASE, params, ...asOpts(opt) });
export const getCustomer = (id, params = {}, opt) =>
  req(`/view/${encodeURIComponent(id)}`, { base: CUSTOMER_BASE, params, ...asOpts(opt) });
export const createCustomer = (body, opt) =>
  req(`/create`, { base: CUSTOMER_BASE, method: 'POST', body, ...asOpts(opt) });
export const updateCustomer = (id, body, opt) =>
  req(`/update/${encodeURIComponent(id)}`, { base: CUSTOMER_BASE, method: 'PUT', body, ...asOpts(opt) });
export const deleteCustomer = (id, opt) =>
  req(`/delete/${encodeURIComponent(id)}`, { base: CUSTOMER_BASE, method: 'DELETE', ...asOpts(opt) });
export const exportCustomersCSV = (params = {}) =>
  req(`/export`, { base: CUSTOMER_BASE, params, response: 'blob' }); // downloads Blob

// Branches
export const listBranches  = (customer_id, opt) => req(`/branch/list`,   { base: CUSTOMER_BASE, params: { customer_id }, ...asOpts(opt) });
export const createBranch  = (body, opt)        => req(`/branch/create`, { base: CUSTOMER_BASE, method: 'POST', body, ...asOpts(opt) });
export const updateBranch  = (id, body, opt)    => req(`/branch/update/${encodeURIComponent(id)}`, { base: CUSTOMER_BASE, method: 'PUT', body, ...asOpts(opt) });
export const deleteBranch  = (id, opt)          => req(`/branch/delete/${encodeURIComponent(id)}`, { base: CUSTOMER_BASE, method: 'DELETE', ...asOpts(opt) });

// Shipping locations
export const listShipping  = (branch_id, opt)   => req(`/shipping/list`, { base: CUSTOMER_BASE, params: { branch_id }, ...asOpts(opt) });
export const createShipping = (body, opt)       => req(`/shipping/create`, { base: CUSTOMER_BASE, method: 'POST', body, ...asOpts(opt) });
export const updateShipping = (id, body, opt)   => req(`/shipping/update/${encodeURIComponent(id)}`, { base: CUSTOMER_BASE, method: 'PUT', body, ...asOpts(opt) });
export const deleteShipping = (id, opt)         => req(`/shipping/delete/${encodeURIComponent(id)}`, { base: CUSTOMER_BASE, method: 'DELETE', ...asOpts(opt) });

// Contacts + links
export const listContacts  = (customer_id, opt) => req(`/contact/list`, { base: CUSTOMER_BASE, params: { customer_id }, ...asOpts(opt) });
export const contactLinks  = (customer_id, opt) => req(`/contact/links`, { base: CUSTOMER_BASE, params: { customer_id }, ...asOpts(opt) });
export const createContact = (body, opt)        => req(`/contact/create`, { base: CUSTOMER_BASE, method: 'POST', body, ...asOpts(opt) });
export const deleteContact = (id, opt)          => req(`/contact/delete/${encodeURIComponent(id)}`, { base: CUSTOMER_BASE, method: 'DELETE', ...asOpts(opt) });
export const linkContact   = ({ contact_id, branch_id, is_primary = false }, opt) =>
  req(`/contact/link`, { base: CUSTOMER_BASE, method: 'POST', body: { contact_id, branch_id, is_primary }, ...asOpts(opt) });
export const unlinkContact = ({ contact_id, branch_id }, opt) =>
  req(`/contact/unlink`, { base: CUSTOMER_BASE, method: 'POST', body: { contact_id, branch_id }, ...asOpts(opt) });

// Customer media
export const uploadCustomerImage = (file, extra = {}) => {
  const fd = new FormData();
  fd.append('file', file);
  Object.entries(extra || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') fd.append(k, v);
  });
  return req(`/upload`, { base: CUSTOMER_MEDIA, method: 'POST', body: fd });
};
export const customerMediaURL = (keyOrUrl) => {
  if (!keyOrUrl) return '';
  const s = String(keyOrUrl);
  if (s.startsWith('http') || s.startsWith('/customer/media/')) return s;
  return `${CUSTOMER_MEDIA}/${encodeURIComponent(s)}`;
};
export const getSalesPaidSeries = (params = {}, opt) =>
  req(`/metrics/paid-series`, { base: SALES_BASE, params, ...asOpts(opt) });

