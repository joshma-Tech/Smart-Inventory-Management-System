// global-frontend/src/pages/suppliers.jsx
import { lazy, Suspense } from 'react';

const SuppliersRemote = lazy(() => import('supplier_app/SuppliersPage'));

export default function Suppliers() {
  return (
    <Suspense fallback={<div className="p-4">Loading suppliers…</div>}>
      <SuppliersRemote />
    </Suspense>
  );
}