import { Outlet } from 'react-router-dom';
import { useState } from 'react';
import Topbar from './topbar.jsx';
import Sidebar from './sidebar.jsx';

export default function Layout({ appName, menu, user, company, notifications }) {
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState('');

  const onLogout = async () => {
    try {
      const proto = window.location.protocol;
      const host  = window.location.hostname;
      await fetch(`${proto}//${host}:40001/login/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } finally {
      window.location.assign(`${window.location.protocol}//${window.location.hostname}:5173`);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-900 text-neutral-100 flex flex-col">
      <Topbar
        title={appName || 'Global Backend'}
        onToggleSidebar={() => setCollapsed(s => !s)}
        onSearch={setQuery}
        notifications={notifications}
        user={user}
        onLogout={onLogout}
      />

      <div className="flex flex-1 min-h-0">
        <Sidebar
          menu={menu}
          collapsed={collapsed}
          search={query}
          company={company}
          user={user}
        />
        <main className="flex-1 p-4 overflow-auto bg-neutral-50 text-neutral-900 rounded-tl-2xl">
          <Outlet />
        </main>
      </div>
    </div>
  );
}