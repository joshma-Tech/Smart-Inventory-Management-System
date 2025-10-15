// DEV-only settings client (talks to API gateway :40001)
import client from './client.js';

const proto = window.location.protocol;
const host  = window.location.hostname;
const ROOT  = `${proto}//${host}:40001`; // ← DEV ONLY

export function companyLogoURL(keyOrUrl) {
  if (!keyOrUrl) return '';
  const s = String(keyOrUrl);
  if (s.startsWith('http') || s.startsWith('/settings/media-logo/')) return s;
  return `${ROOT}/settings/media-logo/${encodeURIComponent(s)}`;
}

export async function listCompanies(params = {}) {
  // Gateway route: /settings/company/list
  const { data } = await client.get('/settings/company/list', { params });
  return data;
}