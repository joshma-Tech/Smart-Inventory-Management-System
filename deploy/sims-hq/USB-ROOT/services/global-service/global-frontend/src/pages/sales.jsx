import { lazy, Suspense } from 'react';

const SalesPage = lazy(() => import('sales/SalesPage'));

export default function Sales() {
  return (
    <Suspense fallback={<div className="p-4">Loading sales…</div>}>
      <SalesPage />
    </Suspense>
  );
}