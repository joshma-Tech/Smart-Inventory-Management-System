import { lazy, Suspense } from 'react';
const ProductRegisterRemote = lazy(() => import('product_app/ProductRegisterPage'));

export default function ProductRegister() {
  return (
    <Suspense fallback={<div className="p-4">Loading product register…</div>}>
      <ProductRegisterRemote />
    </Suspense>
  );
}