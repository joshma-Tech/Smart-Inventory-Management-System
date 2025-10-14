// src/pages/dashboard.jsx
import { lazy, Suspense } from 'react';
const DashboardPage = lazy(() => import('sales/DashboardPage'));
export default function Dashboard() {
  return (
    <Suspense fallback={<div className="p-4">Loading dashboard…</div>}>
      <DashboardPage />
    </Suspense>
  );
}