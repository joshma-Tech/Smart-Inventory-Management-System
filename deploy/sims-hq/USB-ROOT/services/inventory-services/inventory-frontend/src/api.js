// src/api.js
const proto = window.location.protocol;
const host  = window.location.hostname;

export const API_ROOT        = `${proto}//${host}:40001`;
export const INVENTORY_BASE  = `${API_ROOT}/inventory/location`;
export const INVENTORY_PING  = `${API_ROOT}/inventory/ping`;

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
    throw new Error(text || `Request failed: ${res.status}`);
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