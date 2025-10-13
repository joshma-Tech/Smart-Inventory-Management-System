import { lazy, Suspense } from 'react';

const CustomerRemote = lazy(() => import('customer/CustomerPage'));

export default function Customers() {
  return (
    <Suspense fallback={<div className="p-4">Loading customers…</div>}>
      <CustomerRemote />
    </Suspense>
  );
}