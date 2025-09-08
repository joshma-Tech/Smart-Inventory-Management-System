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
    <div className="p-card" style={{ textAlign: 'center', padding: '2.5rem' }}>
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 56,
          height: 56,
          borderRadius: '9999px',
          background: '#f3f4f6',
          border: '1px solid #e5e7eb',
          marginBottom: 12,
        }}
      >
        <ClipboardList size={28} color="#6b7280" aria-hidden="true" />
      </div>

      <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600, color: '#111827' }}>
        {title}
      </h3>
      <p style={{ marginTop: 4, fontSize: '0.875rem', color: '#6b7280' }}>{subtitle}</p>

      <div style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
        <button
          type="button"
          onClick={onNewGST}
          className="p-btn p-btn--primary"
        >
          <Plus size={16} />
          New GST PO
        </button>

        <button
          type="button"
          onClick={onNewLocal}
          className="p-btn"
        >
          <Plus size={16} />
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

[Notes]
- Converted Tailwind classes to `purchase.css` classes:
  - Container → `p-card` with inline centering/padding.
  - Buttons → `p-btn p-btn--primary` and `p-btn`.
- Kept lucide icons; no Tailwind utilities remain.
*/