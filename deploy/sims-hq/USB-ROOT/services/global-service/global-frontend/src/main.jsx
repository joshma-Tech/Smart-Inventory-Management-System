import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';

// ---- Global 403 trap for *all* fetch requests (shell + remotes) ----
(() => 
  {
  if (typeof window === 'undefined' || !window.fetch) return;
  const origFetch = window.fetch;
  window.fetch = async (...args) => {
    const res = await origFetch(...args);
    try {
            if (res && res.status === 403) {
        const clone = res.clone();
        const ct = clone.headers.get('content-type') || '';
        let payload = null;
        if (ct.includes('application/json')) payload = await clone.json();
        else payload = { message: await clone.text() };
        const msg = payload?.error || payload?.message || 'Access denied';
        const missing = payload?.missing || (/missing '([^']+)'/i.exec(String(msg))?.[1] ?? null);
        window.dispatchEvent(new CustomEvent('app:forbidden', { detail: { message: msg, missing } }));
      }
    } catch {}
    return res;
  };
})();


ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);