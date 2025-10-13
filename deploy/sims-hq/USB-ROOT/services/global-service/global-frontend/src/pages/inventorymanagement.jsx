import { lazy, Suspense } from 'react';

const InventoryManagementPage = lazy(() => import('inventory/InventoryManagementPage'));

export default function InventoryManagement() {
  return (
    <Suspense fallback={<div className="p-4">Loading inventory management…</div>}>
      <InventoryManagementPage />
    </Suspense>
  );
}