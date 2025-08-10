// Final API file – All calls go through API Gateway inside Docker
const API_BASE_URL = 'http://api-gateway-service:40001/api';

// ----------- USERS -----------
export async function fetchUsers() {
  const res = await fetch(`${API_BASE_URL}/user/list`);
  if (!res.ok) throw new Error('Failed to fetch users');
  return res.json();
}

export async function createUser(data) {
  const res = await fetch(`${API_BASE_URL}/user/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to create user');
  return res.json();
}

export async function updateUser(id, data) {
  const res = await fetch(`${API_BASE_URL}/user/update/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to update user');
  return res.json();
}

export async function deleteUser(id) {
  const res = await fetch(`${API_BASE_URL}/user/delete/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to delete user');
  return res.json();
}

// ----------- DESIGNATIONS -----------
export async function createDesignation(data) {
  const res = await fetch(`${API_BASE_URL}/designation/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to create designation');
  return res.json();
}

export async function fetchDesignations() {
  const res = await fetch(`${API_BASE_URL}/designation/list`);
  if (!res.ok) throw new Error('Failed to fetch designations');
  return res.json();
}

export async function updateDesignation(id, data) {
  const res = await fetch(`${API_BASE_URL}/designation/update/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to update designation');
  return res.json();
}

export async function disableDesignation(id, data) {
  const res = await fetch(`${API_BASE_URL}/designation/disable/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to disable designation');
  return res.json();
}

// ----------- PERMISSIONS -----------
export async function fetchAllPermissions() {
  const res = await fetch(`${API_BASE_URL}/permission/all`);
  if (!res.ok) throw new Error('Failed to fetch permissions');
  return res.json();
}

export async function assignPermission(data) {
  const res = await fetch(`${API_BASE_URL}/permission/assign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to assign permission');
  return res.json();
}

export async function fetchPermissionsByDesignation(id) {
  const res = await fetch(`${API_BASE_URL}/permission/designation/${id}`);
  if (!res.ok) throw new Error('Failed to fetch permissions for designation');
  return res.json();
}