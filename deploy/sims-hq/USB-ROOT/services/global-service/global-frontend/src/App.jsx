import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import client from './api/client.js';
import Layout from './components/layout.jsx';
import Dashboard from './pages/dashboard.jsx';
import Users from './pages/users.jsx';
import Designations from './pages/designations.jsx';
import Permissions from './pages/permissions.jsx';
import './index.css';

export default function App() {
  const [settings, setSettings] = useState(null);
  const [menu, setMenu] = useState([]);

  useEffect(() => {
    // fetch settings + menu
    (async () => {
      try {
        const [s, m] = await Promise.all([
          client.get('/global/settings'),
          client.get('/global/menu'),
        ]);
        setSettings(s.data);
        setMenu(m.data || []);
      } catch (e) {
        console.error('load error', e);
      }
    })();
  }, []);

  // optional: fallback while loading
  if (!settings) {
    return <div className="p-6 text-center">Loading…</div>;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout appName={settings.appName} menu={menu} />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/users" element={<Users />} />
          <Route path="/designations" element={<Designations />} />
          <Route path="/permissions" element={<Permissions />} />
          <Route path="*" element={<div>Not found</div>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}