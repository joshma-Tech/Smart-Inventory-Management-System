// src/App.jsx
import { useEffect, useState, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import client from './api/client.js';
import Layout from './components/layout.jsx';
import Dashboard from './pages/dashboard.jsx';
import Designations from './pages/designations.jsx';
import Permissions from './pages/permissions.jsx';
import Users from './pages/users.jsx';
import './index.css';

// ⬇️ load from supplier MF remote
const Suppliers = lazy(() => import('supplier_app/SuppliersPage'));

export default function App() {
  const [settings, setSettings] = useState(null);
  const [menu, setMenu] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const [s, m] = await Promise.all([
          client.get('/global/settings'),
          client.get('/global/menu'),
        ]);
        setSettings(s.data);
        // If backend returns a menu, use it; otherwise our fallback below
        if (Array.isArray(m.data) && m.data.length) {
          setMenu(m.data);
        } else {
          setMenu([
            { label: 'Dashboard', route: '/dashboard' },
            {
              label: 'User Management',
              children: [
                { label: 'Users', route: '/users' },
                { label: 'Designation Management', route: '/designations' },
                { label: 'Permissions', route: '/permissions' },
              ],
            },
            // 👇 NEW
            {
              label: 'Supplier',
              children: [
                { label: 'Suppliers', route: '/suppliers' },
              ],
            },
          ]);
        }
      } catch (e) {
        console.error('load error', e);
        setSettings({ appName: 'Global Backend', company: { name:'MyCo' }, user: { name:'User'} });
        setMenu([
          { label: 'Dashboard', route: '/dashboard' },
          {
            label: 'User Management',
            children: [
              { label: 'Users', route: '/users' },
              { label: 'Designation Management', route: '/designations' },
              { label: 'Permissions', route: '/permissions' },
            ],
          },
          // 👇 NEW fallback
          {
            label: 'Supplier',
            children: [{ label: 'Suppliers', route: '/suppliers' }],
          },
        ]);
      }
    })();
  }, []);

  if (!settings) return <div className="p-6 text-center">Loading…</div>;

  return (
    <BrowserRouter>
      <Routes>
        <Route
          element={
            <Layout
              appName={settings.appName}
              menu={menu}
              company={settings.company}
              user={settings.user}
              notifications={settings.notifications || 0}
            />
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/users" element={<Users />} />
          <Route path="/designations" element={<Designations />} />
          <Route path="/permissions" element={<Permissions />} />

          {/* 👇 Supplier route via remote */}
          <Route
            path="/suppliers"
            element={
              <Suspense fallback={<div className="p-4">Loading suppliers…</div>}>
                <Suppliers />
              </Suspense>
            }
          />

          <Route path="*" element={<div className="p-4">Not found</div>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}