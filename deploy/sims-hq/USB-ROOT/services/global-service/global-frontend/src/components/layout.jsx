import { Outlet } from 'react-router-dom';
import { useState } from 'react';
import Topbar from './topbar.jsx';
import Sidebar from './sidebar.jsx';

export default function Layout({ appName, menu }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 flex flex-col">
      <Topbar title={appName} onToggleSidebar={() => setCollapsed(s => !s)} />
      {/* This row fills leftover height */}
      <div className="flex flex-1 min-h-0">
        <Sidebar menu={menu} collapsed={collapsed} />
        <main className="flex-1 p-4 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}