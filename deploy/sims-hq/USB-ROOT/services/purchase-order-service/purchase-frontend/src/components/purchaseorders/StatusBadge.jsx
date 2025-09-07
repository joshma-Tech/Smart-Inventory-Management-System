// src/components/purchaseorders/StatusBadge.jsx
import React from 'react';

const VARIANT = {
  draft: 'p-badge--draft',
  confirmed: 'p-badge--confirmed',
  cancelled: 'p-badge--cancelled',
  expired: 'p-badge--expired',
  open: 'p-badge--open',
};

const LABELS = {
  draft: 'Draft',
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
  expired: 'Expired',
  open: 'Open',
};

export default function StatusBadge({ status = 'draft', className = '' }) {
  const key = String(status).toLowerCase();
  const label = LABELS[key] ?? String(status);
  const variant = VARIANT[key] ?? VARIANT.draft;

  return (
    <span
      className={`p-badge ${variant} ${className}`}
      title={label}
      aria-label={`status: ${label}`}
    >
      {label}
    </span>
  );
}

/*
[Notes]
- Uses purchase.css classes: .p-badge + .p-badge--{draft|confirmed|cancelled|expired|open}
- Accepts optional className for extra spacing/layout tweaks.
*/