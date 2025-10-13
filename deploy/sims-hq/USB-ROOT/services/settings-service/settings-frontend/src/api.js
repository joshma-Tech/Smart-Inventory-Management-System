// src/api.js
const proto = window.location.protocol;
const host  = window.location.hostname;

export const API_ROOT      = `${proto}//${host}:40001`;          // ⬅️ no /api
export const SETTINGS_BASE = `${API_ROOT}/settings/company`;
export const SETTINGS_PING = `${API_ROOT}/settings/company/ping`;
export const SETTINGS_MEDIA_BASE = `${API_ROOT}/settings/media-logo`;

export const pingSettings = () =>
  fetch(SETTINGS_PING, { credentials: 'include' });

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

function toQS(params = {}) {
  const pruned = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  );
  const qs = new URLSearchParams(pruned).toString();
  return qs ? `?${qs}` : '';
}

async function req(path, { base = SETTINGS_BASE, method = 'GET', body, headers, params, signal } = {}) {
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
    const err = new Error(msg); err.code = 'FORBIDDEN'; err.missing = payload?.missing || null; throw err;
  }
  if (!res.ok) {
    let text = ''; try { text = await res.text(); } catch {}
    const err = new Error(text || `Request failed: ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json') ? res.json() : null;
}

/* ---------- COMPANY CRUD (match gateway) ---------- */
export const listCompanies = (params = {}, opt) =>
  req(`/list`, { params, ...(opt || {}) });

export const getCompany = (id, opt) =>
  req(`/view/${encodeURIComponent(id)}`, { ...(opt || {}) });

export const createCompany = (body, opt) =>
  req(`/create`, { method: 'POST', body, ...(opt || {}) });

export const updateCompany = (id, body, opt) =>
  req(`/update/${encodeURIComponent(id)}`, { method: 'PUT', body, ...(opt || {}) });

export const deleteCompany = (id, opt) =>
  req(`/delete/${encodeURIComponent(id)}`, { method: 'DELETE', ...(opt || {}) });

export const exportCompaniesCSV = (params = {}) => {
  const url = `${SETTINGS_BASE}/export${toQS(params)}`;
  window.open(url, '_blank');
};