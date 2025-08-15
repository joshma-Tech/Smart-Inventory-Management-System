// src/api/api.js
const proto = window.location.protocol;        // "http:" or "https:"
const host  = window.location.hostname;        // localhost or LAN IP
const API_BASE = `${proto}//${host}:40001/usermanagement`;

async function req(path, opts = {}) {
  const hasBody = opts.body !== undefined && !(opts.body instanceof FormData);
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',                    // send jwt cookie
    headers: {
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.headers || {}),
    },
    ...opts,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `Request failed: ${res.status}`);
  }
  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json') ? res.json() : null;
}

// USERS
export const fetchUsers  = () => req('/user/list');
export const createUser  = (data) => req('/user/create', { method: 'POST', body: JSON.stringify(data) });
export const updateUser  = (id, data) => req(`/user/update/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteUser  = (id) => req(`/user/delete/${id}`, { method: 'DELETE' });

// DESIGNATIONS
export const createDesignation  = (data) => req('/designation/create', { method: 'POST', body: JSON.stringify(data) });
export const fetchDesignations  = () => req('/designation/list');
export const updateDesignation  = (id, data) => req(`/designation/update/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const disableDesignation = (id, data = {}) => req(`/designation/disable/${id}`, { method: 'PUT', body: JSON.stringify(data) });

// PERMISSIONS
export const fetchAllPermissions            = () => req('/permission/all');
export const assignPermission               = (data) => req('/permission/assign', { method: 'POST', body: JSON.stringify(data) });
export const fetchPermissionsByDesignation  = (id) => req(`/permission/designation/${id}`);

// ── DEPARTMENTS  (added)
export const fetchDepartments  = () => req('/department/list');
export const createDepartment  = (data) => req('/department/create', { method: 'POST', body: JSON.stringify(data) });
// If you support updates/deletes later:
// export const updateDepartment  = (id, data) => req(`/department/update/${id}`, { method: 'PUT', body: JSON.stringify(data) });
// export const deleteDepartment  = (id) => req(`/department/delete/${id}`, { method: 'DELETE' });

// ── BRANCHES (optional – added for completeness if you call these)
export const fetchBranches = () => req('/branch/list');
export const createBranch  = (data) => req('/branch/create', { method: 'POST', body: JSON.stringify(data) });