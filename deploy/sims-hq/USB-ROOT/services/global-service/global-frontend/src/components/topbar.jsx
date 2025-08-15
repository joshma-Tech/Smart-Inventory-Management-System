import { useState } from 'react';

export default function Topbar({ title, onToggleSidebar, onSearch, onLogout }) {
  const [q, setQ] = useState('');

  return (
    <header className="h-14 px-3 flex items-center justify-between bg-gradient-to-r from-red-700 to-red-500 text-white">
      <div className="flex items-center gap-2">
        <button
          onClick={onToggleSidebar}
          className="rounded-lg bg-white/10 px-3 py-1 hover:bg-white/20"
          title="Toggle sidebar"
        >
          ☰
        </button>
        <h1 className="text-sm sm:text-base font-semibold">{title || 'Global Backend'}</h1>
      </div>

      <div className="flex items-center gap-2">
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); onSearch?.(e.target.value); }}
          placeholder="Search…"
          className="hidden sm:block px-3 py-1 rounded bg-white/15 placeholder-white/70 focus:bg-white/20 outline-none"
        />
        <button
          onClick={onLogout}
          className="rounded-lg bg-white/10 px-3 py-1 hover:bg-white/20"
        >
          Logout
        </button>
      </div>
    </header>
  );
}