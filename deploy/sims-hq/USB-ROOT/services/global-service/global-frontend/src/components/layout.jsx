import { Outlet } from 'react-router-dom';
import { useState } from 'react';
import Sidebar from './sidebar.jsx';

export default function Layout({ appName, menu, user, company, notifications }) {
  const [collapsed, setCollapsed] = useState(true); // start closed

  const onLogout = async () => {
    const proto = window.location.protocol;
    const host  = window.location.hostname;
    try {
      await fetch(`${proto}//${host}:40001/login/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } finally {
      window.location.assign(`${proto}//${host}:5173`);
    }
  };

  return (
<div className="h-screen overflow-hidden bg-neutral-900 text-neutral-100 flex">
      <Sidebar
        menu={menu}
        collapsed={collapsed}
        company={company}
        user={user}
        onLogout={onLogout}
          onToggle={() => setCollapsed(c => !c)}   
      />
          <main
        className="flex-1 h-screen p-4 overflow-y-auto bg-white text-neutral-900 rounded-tl-2xl"
        style={{ transform: 'translateZ(0)' }}  // avoid 1px GPU seams
      >
        <Outlet />
      </main>
    </div>
  );
}