import { lazy, Suspense } from 'react';
const ProductHsnRemote = lazy(() => import('product_app/ProductHsnPage'));

export default function HsnGst() {
  return (
    <Suspense fallback={<div className="p-4">Loading HSN/GST…</div>}>
      <ProductHsnRemote />
    </Suspense>
  );
}