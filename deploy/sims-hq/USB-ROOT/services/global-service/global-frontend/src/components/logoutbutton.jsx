import { useState } from 'react';

export default function Topbar({ title, onToggleSidebar }) {
  const [open, setOpen] = useState(false);

  const proto = window.location.protocol;
  const host  = window.location.hostname;
  const API       = `${proto}//${host}:40001`;
  const LOGIN_URL = `${proto}//${host}:5173`;

  const onLogout = async () => {
    try {
      await fetch(`${API}/auth/logout`,  { method: 'POST', credentials: 'include' });
    } catch {}
    window.location.assign(LOGIN_URL);
  };

  

  return (
    <header className="h-14 sticky top-0 z-20 flex items-center px-4 border-b
                       bg-gradient-to-r from-red-700 via-red-800 to-black text-white">
      <button
        onClick={onToggleSidebar}
        className="mr-3 rounded-lg border border-white/20 px-3 py-1 text-sm hover:bg-white/10"
        aria-label="Toggle sidebar"
      >
        ☰
      </button>

      <div className="font-semibold">{title || 'Global Backend'}</div>

      {/* Search */}
      <div className="mx-4 flex-1 max-w-xl">
        <input
          type="search"
          placeholder="Search services, pages..."
          className="w-full rounded-lg bg-white/15 text-white placeholder-white/60
                     px-3 py-1.5 outline-none focus:ring-2 focus:ring-white/30"
        />
      </div>

      {/* Right actions */}
      <button
        className="mr-4 rounded-full p-2 hover:bg-white/10"
        aria-label="Notifications"
        title="Notifications"
      >
        🔔
      </button>

      <div className="relative">
        <button
          onClick={() => setOpen(o => !o)}
          className="flex items-center gap-2 rounded-full px-2 py-1 hover:bg-white/10"
        >
          <span className="h-8 w-8 rounded-full bg-white/20 inline-block" />
          <span className="hidden sm:inline">User ▾</span>
        </button>

        {open && (
          <div
            className="absolute right-0 mt-2 w-40 rounded-lg border border-white/10
                       bg-[#121418] text-sm shadow-lg"
            onMouseLeave={() => setOpen(false)}
          >
            <button className="w-full text-left px-3 py-2 hover:bg-white/10">Profile</button>
            <button
              className="w-full text-left px-3 py-2 hover:bg-white/10 text-red-300"
              onClick={onLogout}
            >
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}