import { useEffect, useRef, useState } from 'react';

export default function Topbar({
  title = 'App',
  onToggleSidebar,
  onSearch,                     // (q) => void
  notifications = 0,
  user = { name: 'User' },      // {name, avatarUrl?}
  onLogout,                     // () => void
}) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const onDoc = (e) => {
      if (!menuRef.current) return;
      if (!menuRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('click', onDoc);
    return () => document.removeEventListener('click', onDoc);
  }, []);

  useEffect(() => { onSearch?.(q); }, [q]); // live filter

  return (
    <header className="sticky top-0 z-20 h-14 flex items-center px-4 border-b bg-gradient-to-r from-red-600 to-black text-white">
      <button
        onClick={onToggleSidebar}
        className="mr-3 rounded-lg border border-white/20 px-3 py-1 text-sm hover:bg-white/10"
        aria-label="Toggle sidebar"
      >
        ☰
      </button>

      <h1 className="text-lg font-semibold mr-4">{title}</h1>

      {/* search (service/menu filter) */}
      <div className="hidden md:block flex-1 max-w-xl">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search services, pages…"
          className="w-full rounded-md bg-white/10 placeholder-white/60 text-white px-3 py-2 outline-none border border-white/20 focus:border-white/40"
        />
      </div>

      <div className="flex items-center gap-3 ml-auto">
        {/* notifications */}
        <button className="relative rounded-lg px-3 py-1 hover:bg-white/10" aria-label="Notifications">
          🔔
          {Number(notifications) > 0 && (
            <span className="absolute -top-1 -right-1 text-[10px] px-1.5 py-0.5 rounded-full bg-red-500">
              {notifications > 99 ? '99+' : notifications}
            </span>
          )}
        </button>

        {/* user dropdown */}
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setOpen((s) => !s)}
            className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-white/10"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
              {user?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
              ) : '👤'}
            </span>
            <span className="hidden sm:block text-sm">{user?.name || 'User'}</span>
            <span className="hidden sm:block">▾</span>
          </button>

          {open && (
            <div className="absolute right-0 mt-2 w-44 rounded-lg border border-white/15 bg-black/90 text-white shadow-lg backdrop-blur">
              <button
                className="w-full text-left px-3 py-2 text-sm hover:bg-white/10 rounded-t-lg"
                onClick={() => { setOpen(false); window.location.assign('/profile'); }}
              >
                Profile
              </button>
              <button
                className="w-full text-left px-3 py-2 text-sm hover:bg-white/10"
                onClick={() => { setOpen(false); window.location.assign('/company'); }}
              >
                Company
              </button>
              <button
                className="w-full text-left px-3 py-2 text-sm text-red-300 hover:bg-white/10 rounded-b-lg"
                onClick={() => { setOpen(false); onLogout?.(); }}
              >
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}