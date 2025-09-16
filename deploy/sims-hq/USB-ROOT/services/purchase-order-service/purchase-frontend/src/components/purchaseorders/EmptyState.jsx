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
    <div
      className="p-card"
      role="region"
      aria-label="Empty purchase orders"
      style={{
        textAlign: 'center',
        padding: '3rem 2rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
      }}
    >
      <div
        aria-hidden="true"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 72,
          height: 72,
          borderRadius: 16,
          background: '#fbfbfd',
          border: '1px solid #eef2f7',
          boxShadow: '0 1px 2px rgba(16,24,40,0.03)',
        }}
      >
        <ClipboardList size={34} color="#6b7280" />
      </div>

      <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: '#111827' }}>{title}</h3>

      <p style={{ margin: 0, marginTop: 6, fontSize: 14, color: '#6b7280', maxWidth: 520 }}>
        {subtitle}
      </p>

      <div style={{ marginTop: 16, display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button
          type="button"
          onClick={onNewGST}
          className="p-btn p-btn--primary"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 160 }}
          aria-label="Create new GST purchase order"
        >
          <Plus size={16} />
          <span>New GST PO</span>
        </button>

        <button
          type="button"
          onClick={onNewLocal}
          className="p-btn"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 160 }}
          aria-label="Create new local purchase"
        >
          <Plus size={16} />
          <span>New Local Purchase</span>
        </button>
      </div>
    </div>
  );
}

/*
Notes:
- Kept component self-contained with inline styles so it renders consistently without depending on purchase.css.
- Buttons have aria-labels and larger hit targets (minWidth) for better usability.
- Title/subtitle are configurable via props.
*/