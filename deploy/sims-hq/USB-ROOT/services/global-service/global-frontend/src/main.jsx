// --- lock favicon early (put this at the very top of the file) ---
(function lockFavicon() {
  const href = '/sims.svg?v=2';

  const apply = () => {
    // remove any existing icons first
    document.querySelectorAll('link[rel~="icon"]').forEach(n => n.remove());
    // add ours
    const link = document.createElement('link');
    link.rel = 'icon';
    link.type = 'image/svg+xml';
    link.href = href;
    document.head.appendChild(link);

    const shortcut = document.createElement('link');
    shortcut.rel = 'shortcut icon';
    shortcut.type = 'image/svg+xml';
    shortcut.href = href;
    document.head.appendChild(shortcut);
  };

  apply();

  // If some script changes it later, snap it back.
  const mo = new MutationObserver(() => {
    const cur = document.querySelector('link[rel~="icon"]');
    if (!cur || !cur.href.includes('sims.svg?v=2')) apply();
  });
  mo.observe(document.head, { childList: true, subtree: true });
})();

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