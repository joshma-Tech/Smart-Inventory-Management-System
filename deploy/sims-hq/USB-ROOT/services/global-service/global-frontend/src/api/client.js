// src/api/client.js
import axios from 'axios';
// Use the browser’s current host so it works on LAN (not just localhost)
const proto = window.location.protocol;     // "http:" or "https:"
const host  = window.location.hostname;     // e.g. "172.20.10.13" or "localhost"
const API   = `${proto}//${host}:40001`;    // http://<host>:40001
const client = axios.create({
  baseURL: API,
  timeout: 8000,
  withCredentials: true, // send/receive HttpOnly cookie
});

// Emit 'app:forbidden' on any 403 from shell requests
client.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err?.response?.status;
    if (status === 403) {
      const payload = err.response?.data || {};
      const msg = payload.error || payload.message || 'Access denied';
      const missing =
        payload.missing || (/missing '([^']+)'/i.exec(String(msg))?.[1] ?? null);
      if (typeof window !== 'undefined' && window.dispatchEvent) {
        window.dispatchEvent(new CustomEvent('app:forbidden', { detail: { message: msg, missing } }));
      }
    }
    return Promise.reject(err);
  }
);


export default client;