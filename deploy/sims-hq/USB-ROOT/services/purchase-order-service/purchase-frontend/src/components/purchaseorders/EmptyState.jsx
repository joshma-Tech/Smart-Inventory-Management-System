// src/components/purchaseorders/EmptyState.jsx
import React from 'react';
import { ClipboardList, Plus } from 'lucide-react';

export default function EmptyState({
  title = 'No transactions matching filter',
  subtitle = 'Try adjusting filters or create a new purchase order.',
  onNewGST,
  onNewLocal,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-gray-200 bg-white px-8 py-14 text-center">
      <div className="mb-4 rounded-full bg-gray-50 p-4 ring-1 ring-gray-200">
        <ClipboardList className="h-8 w-8 text-gray-500" aria-hidden="true" />
      </div>

      <h3 className="text-base font-semibold text-gray-900">{title}</h3>
      <p className="mt-1 text-sm text-gray-500">{subtitle}</p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onNewGST}
          className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
        >
          <Plus className="h-4 w-4" />
          New GST PO
        </button>
        <button
          type="button"
          onClick={onNewLocal}
          className="inline-flex items-center gap-2 rounded-md bg-sky-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
        >
          <Plus className="h-4 w-4" />
          New Local Purchase
        </button>
      </div>
    </div>
  );
}

/*
[Logs]
- onNewGST(): fired when user clicks "New GST PO" (create GST draft).
- onNewLocal(): fired when user clicks "New Local Purchase" (create NON_GST draft).
*/