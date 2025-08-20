import { lazy, Suspense } from 'react';
const ProductCatalogueRemote = lazy(() => import('product_app/ProductCataloguePage'));

export default function ProductCatalogue() {
  return (
    <Suspense fallback={<div className="p-4">Loading product catalogue…</div>}>
      <ProductCatalogueRemote />
    </Suspense>
  );
}