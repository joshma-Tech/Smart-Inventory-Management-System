import { lazy, Suspense } from 'react';

// 👇 import the new remote page (NOT InventoryManagementPage)
const InventoryInsightsPage = lazy(() => import('inventory/InventoryInsightsPage'));

export default function ProductInsights() {
  return (
    <Suspense fallback={<div className="p-4">Loading product insights…</div>}>
      <InventoryInsightsPage />
    </Suspense>
  );
}