import React, { Suspense } from 'react';
const RemotePurchaseApp = React.lazy(() => import('purchase/App'));

export default function PurchaseHost() {
  return (
    <Suspense fallback={<div>Loading Purchases…</div>}>
      <RemotePurchaseApp />
    </Suspense>
  );
}