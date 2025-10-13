import { lazy, Suspense } from 'react';

const PutAwayPage = lazy(() => import('inventory/PutAwayPage'));

export default function InventoryPutAway() {
  return (
    <Suspense fallback={<div className="p-4">Loading put-away…</div>}>
      <PutAwayPage />
    </Suspense>
  );
}