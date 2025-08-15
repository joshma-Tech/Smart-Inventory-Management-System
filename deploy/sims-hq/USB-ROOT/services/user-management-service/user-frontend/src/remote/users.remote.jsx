// Force the host to load the remote's CSS from the **remote origin** (not 5176)
import baseHref from '../styles/index.css?url';
import usersHref from '../styles/users/users.css?url';

// Find the URL that loaded this remote (…:5174/assets/remoteEntry.js)
function guessRemoteOrigin() {
  if (typeof document !== 'undefined') {
    const scripts = document.querySelectorAll('script[src]');
    for (const s of scripts) {
      try {
        const u = new URL(s.src, window.location.href);
        if (u.pathname.endsWith('/assets/remoteEntry.js')) {
          // e.g. http://localhost:5174
          return `${u.protocol}//${u.host}`;
        }
      } catch {}
    }
  }
  // Fallback to 5174 (your user-frontend port)
  return `${window.location.protocol}//${window.location.hostname}:5174`;
}

const REMOTE_ORIGIN = guessRemoteOrigin();

function absoluteFromRemote(href) {
  // href is usually "/assets/xxx.css"
  try { return new URL(href, REMOTE_ORIGIN).href; } catch { return href; }
}

function ensureStyles(href) {
  if (!href) return;
  const abs = absoluteFromRemote(href);
  if (document.querySelector(`link[data-um-href="${abs}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = abs;
  link.setAttribute('data-um-href', abs);
  document.head.appendChild(link);
}

if (typeof window !== 'undefined') {
  ensureStyles(baseHref);
  ensureStyles(usersHref);
}

// Keep these so the remote also looks correct when run standalone (dev)
import '../styles/index.css';
import '../styles/users/users.css';

export { default } from '../pages/user-dashboard.jsx';