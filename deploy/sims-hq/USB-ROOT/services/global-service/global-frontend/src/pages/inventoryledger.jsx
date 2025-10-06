// src/pages/inventoryledger.jsx
import { lazy, Suspense } from 'react';

const InventoryLedgerPage = lazy(() => import('inventory/InventoryLedgerPage'));

export default function InventoryLedger() {
  return (
    <Suspense fallback={<div className="p-4">Loading inventory ledger…</div>}>
      <InventoryLedgerPage />
    </Suspense>
  );
}