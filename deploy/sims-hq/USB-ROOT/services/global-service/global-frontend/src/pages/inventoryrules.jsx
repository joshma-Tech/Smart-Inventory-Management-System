import { lazy, Suspense } from 'react';

const InventoryRulesPage = lazy(() => import('inventory/InventoryRulesPage'));

export default function InventoryRules() {
  return (
    <Suspense fallback={<div className="p-4">Loading inventory rules…</div>}>
      <InventoryRulesPage />
    </Suspense>
  );
}