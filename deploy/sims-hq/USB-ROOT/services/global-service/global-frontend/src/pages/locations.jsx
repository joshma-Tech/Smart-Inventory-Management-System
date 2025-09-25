// src/pages/InventoryLocations.jsx
import { lazy, Suspense } from 'react';

const LocationsPage = lazy(() => import('inventory/LocationsPage'));

export default function InventoryLocations() {
  return (
    <Suspense fallback={<div className="p-4">Loading inventory locations…</div>}>
      <LocationsPage />
    </Suspense>
  );
}