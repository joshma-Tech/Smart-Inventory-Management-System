// src/api.js
// Gateway base → http(s)://<host>:40001/purchase
const proto = window.location.protocol;
const host  = window.location.hostname;
const GATEWAY = `${proto}//${host}:40001`;
const API_BASE = `${GATEWAY}/purchase`;

function toQS(params = {}) {
  const pruned = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  );
  const qs = new URLSearchParams(pruned).toString();
  return qs ? `?${qs}` : '';
}

async function req(path, { method = 'GET', body, headers, params, signal } = {}) {
  const url = `${API_BASE}${path}${toQS(params)}`;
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

    if (typeof window !== 'undefined' && window.dispatchEvent) {
      window.dispatchEvent(new CustomEvent('app:forbidden', { detail: { message: msg, missing } }));
    }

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

// ---- Purchase APIs ----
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

export const addAttachment    = (id, body)       => req(`/po/${id}/attachments`, { method: 'POST', body });
export const deleteAttachment = (id, attId)      => req(`/po/${id}/attachments/${attId}`, { method: 'DELETE' });

// (optional) QC templates
export const listQcTemplates  = (params = {}) => req(`/qc/templates`, { params });