// src/App.jsx
import React, { useEffect, useState, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import client from './api/client.js';
import { listCompanies, companyLogoURL } from './api/settings.js';
import Layout from './components/layout.jsx';
import Dashboard from './pages/dashboard.jsx';
import Users from './pages/users.jsx';
import Designations from './pages/designations.jsx';
import Permissions from './pages/permissions.jsx';
import PermissionPopup from './system/PermissionPopup.jsx';
import PurchaseHost from './pages/PurchaseHost.jsx';
import InventoryLocations from './pages/locations.jsx';
import InventoryPutAway from './pages/putaway.jsx';
import InventoryManagement from './pages/inventorymanagement.jsx';
import InventoryRules from './pages/inventoryrules.jsx';
import InventoryLedger from './pages/inventoryledger.jsx';
import ProductInsights from './pages/productinsights.jsx';
import Company from './pages/company.jsx';
import Customers from './pages/customer.jsx';
import Sales from './pages/sales.jsx';

import './index.css';

// Product pages are local wrappers that lazy-load the remote inside themselves
import ProductCatalogue from './pages/productCatalogue.jsx';
import ProductRegister from './pages/productRegister.jsx';
import HsnGst from './pages/hsnGst.jsx';
import Grn from './pages/grn.jsx';
// Supplier page: importing remote directly (no local wrapper)
const Suppliers = lazy(() => import('supplier_app/SuppliersPage'));
const PurchaseApp = lazy(() => import('purchase/App'));

export default function App() {
  const [settings, setSettings] = useState(null);
  const [menu, setMenu] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const [s, m, companies] = await Promise.all([
          client.get('/global/settings'),
          client.get('/global/menu'),
          listCompanies({ limit: 1 }),
        ]);
                const c =
          companies?.rows?.[0] ??
          companies?.data?.[0] ??
          companies?.[0] ?? null;

        const company = {
          id: c?.id ?? s.data?.company?.id ?? null,
          name: c?.name ?? s.data?.company?.name ?? 'Company',
          logoUrl: companyLogoURL(c?.logo_key ?? c?.logo ?? c?.logo_url),
        };

        setSettings({ ...(s.data || {}), company });
        setMenu(Array.isArray(m.data) ? m.data : []);
      } catch (e) {
        console.error('load error', e);
        setSettings({
          appName: 'Global Backend',
          company: { name: 'Company', logoUrl: '' },
          user: { name: 'User' },
          notifications: 0,
        });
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
          {
            label: 'Supplier Management',
            children: [{ label: 'Supplier', route: '/suppliers' }],
          },
        ]);
      }
    })();
  }, []);

  if (!settings) return <div className="p-6 text-center">Loading…</div>;

  return (
    <BrowserRouter>
      {/* Global 403 catcher dialog */}
      <PermissionPopup />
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

          {/* Supplier MF page (direct remote) */}
          <Route
            path="/suppliers"
            element={
              <Suspense fallback={<div className="p-4">Loading suppliers…</div>}>
                <Suppliers />
              </Suspense>
            }
          />

          {/* Product MF pages (via local wrappers) */}
          <Route path="/products" element={<ProductCatalogue />} />
          <Route path="/products/register" element={<ProductRegister />} />
          <Route path="/hsn" element={<HsnGst />} />

{/* Purchase MF (mounts its own subroutes) */}
<Route path="/purchase/*" element={<PurchaseHost />} />
{/* GRN direct wrapper route (must have /* for nested routes inside GrnDashboard) */}
<Route path="/grn/*" element={<Grn />} />

<Route path="/inventory/settings/locations" element={<InventoryLocations />} />
<Route path="/inventory/operations/rules" element={<InventoryRules />} /> 
<Route path="/inventory/operations/putaway" element={<InventoryPutAway />} />
<Route path="/inventory/operations/management" element={<InventoryManagement />} />
<Route path="/inventory/operations/ledger" element={<InventoryLedger />} />
<Route path="/inventory/operations/insights" element={<ProductInsights />} />
<Route path="/settings/company" element={<Company />} />
<Route path="/customers" element={<Customers />} />
<Route path="/sales/*" element={<Sales />} />

{/* Catch-all */}
<Route path="*" element={<div className="p-4">Not found</div>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}