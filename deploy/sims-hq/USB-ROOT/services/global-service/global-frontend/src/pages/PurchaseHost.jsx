import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

const PurchaseOrdersPage = lazy(() => import('purchase/PurchaseOrdersPage'));
const GrnPage = lazy(() => import('purchase/GrnPage')); 

export default function PurchaseHost() {
  return (
    <Routes>
      <Route index element={<Navigate to="orders" replace />} />
      
      <Route
        path="orders/*"
        element={
          <Suspense fallback={<div className="p-4">Loading purchase orders…</div>}>
            <PurchaseOrdersPage />
          </Suspense>
        }
      />


      <Route path="*" element={<div className="p-4">Purchase: page not found</div>} />
    </Routes>
  );
}