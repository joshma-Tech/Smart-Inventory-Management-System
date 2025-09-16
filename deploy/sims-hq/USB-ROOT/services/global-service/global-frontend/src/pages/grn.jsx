// src/pages/grn.jsx
import { lazy, Suspense } from 'react';

const GrnRemote = lazy(() => import('purchase/GrnPage'));

export default function Grn() {
  return (
    <Suspense fallback={<div className="p-4">Loading Goods Receiving…</div>}>
      <GrnRemote />
    </Suspense>
  );
}