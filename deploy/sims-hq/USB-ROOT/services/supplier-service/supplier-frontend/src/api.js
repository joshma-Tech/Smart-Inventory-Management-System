// All calls go straight to the API Gateway (same host, port 40001)
const proto = window.location.protocol;
const host  = window.location.hostname;
const API_BASE = `${proto}//${host}:40001/supplier`;

async function req(path, opts = {}) {
  const hasJsonBody = opts.body !== undefined && !(opts.body instanceof FormData);

  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      ...(hasJsonBody ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.headers || {}),
    },
    ...opts,
  });

  // <-- 403: tell the shell to show the global permission popup
  if (res.status === 403) {
    let payload = null;
    try { payload = await res.json(); } catch {}
    const msg = (payload && (payload.error || payload.message)) || 'Access denied';
    const missingFromMsg = /missing '([^']+)'/i.exec(String(msg || ''))?.[1] || null;
    const missing = payload?.missing || missingFromMsg;

    if (typeof window !== 'undefined' && window.dispatchEvent) {
      window.dispatchEvent(new CustomEvent('app:forbidden', {
        detail: { message: msg, missing }
      }));
    }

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

// ---- Suppliers API ----
export const pingSupplier   = () => req('/ping');
export const listSuppliers  = (params = {}) =>
  req(`/list?${new URLSearchParams(params).toString()}`);
export const createSupplier = (data) =>
  req('/create', { method: 'POST', body: JSON.stringify(data) });
export const updateSupplier = (id, data) =>
  req(`/update/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteSupplier = (id) =>
  req(`/delete/${id}`, { method: 'DELETE' });