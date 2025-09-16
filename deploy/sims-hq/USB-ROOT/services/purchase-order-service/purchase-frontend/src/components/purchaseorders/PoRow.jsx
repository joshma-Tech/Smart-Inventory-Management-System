// src/components/purchaseorders/PoRow.jsx
import React from 'react';
import StatusBadge from './StatusBadge.jsx';

function classNames(...xs) {
  return xs.filter(Boolean).join(' ');
}

export default function PoRow({
  id,
  date = '—',
  number = '—',
  supplier = '—',
  validTill = '—',
  amount = '—',
  status = 'draft',                 // 'draft' | 'confirmed' | 'cancelled' | 'expired'
  regime = 'GST',                   // 'GST' | 'NON_GST'
  raw,                              // full PO (optional)
  onOpen,
  onConfirm,
  onCancel,
  onDelete,
  onExport,
}) {
  const isDraft = String(status).toLowerCase() === 'draft';
  const isConfirmed = String(status).toLowerCase() === 'confirmed';
  const isCancelled = String(status).toLowerCase() === 'cancelled';
  const isExpired = String(status).toLowerCase() === 'expired';

  const canOpen = true;                   // always (view)
  const canEdit = isDraft;                // edit only in draft
  const canConfirm = isDraft;             // server enforces ≥1 line
  const canCancel = isDraft || isConfirmed;
  const canDelete = isDraft;
  const canExport = true;

  const regimeChip =
    String(regime).toUpperCase() === 'NON_GST'
      ? <span className="p-chip" style={{ marginLeft: 8 }}>Local</span>
      : <span className="p-chip" style={{ marginLeft: 8 }}>GST</span>;

  return (
    <tr>
      <td>{date}</td>

      <td>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className={classNames(number === '—' ? '' : '')}>{number}</span>
          {regimeChip}
        </div>
      </td>

      <td>{supplier}</td>
      <td>{validTill}</td>

      <td className="is-num">{amount}</td>

      <td>
        <StatusBadge status={status} />
      </td>

      <td>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          {/* View / Edit */}
          <button
            type="button"
            onClick={() => {
              console.debug('[PoRow] open →', { id, status, canEdit }); // debug
              onOpen?.(raw ?? { id });
            }}
            className="p-btn"
            title={canEdit ? 'View / Edit' : 'View'}
          >
            {canEdit ? 'View / Edit' : 'View'}
          </button>

          {/* Confirm */}
          <button
            type="button"
            disabled={!canConfirm}
            onClick={() => {
              console.debug('[PoRow] confirm.click →', { id }); // debug
              onConfirm?.(raw ?? { id });
            }}
            className="p-btn p-btn--primary"
            title={canConfirm ? 'Confirm order' : 'Only draft can be confirmed'}
          >
            Confirm
          </button>

          {/* Cancel */}
          <button
            type="button"
            disabled={!canCancel || isCancelled}
            onClick={() => {
              console.debug('[PoRow] cancel.click →', { id }); // debug
              onCancel?.(raw ?? { id });
            }}
            className="p-btn"
            title={isCancelled ? 'Already cancelled' : 'Cancel order'}
          >
            Cancel
          </button>

          {/* Export */}
          <button
            type="button"
            onClick={() => {
              console.debug('[PoRow] export.click →', { id }); // debug
              onExport?.(raw ?? { id });
            }}
            className="p-btn"
            title="Export"
          >
            Export
          </button>

          {/* Delete */}
          <button
            type="button"
            disabled={!canDelete}
            onClick={() => {
              console.debug('[PoRow] delete.click →', { id }); // debug
              onDelete?.(raw ?? { id });
            }}
            className="p-btn p-btn--danger"
            title={canDelete ? 'Delete draft' : 'Only draft can be deleted'}
          >
            Delete
          </button>
        </div>
      </td>
    </tr>
  );
}

/*
[Logs]
- open:   console.debug('[PoRow] open →', { id, status, canEdit })
- confirm:console.debug('[PoRow] confirm.click →', { id })
- cancel: console.debug('[PoRow] cancel.click →', { id })
- export: console.debug('[PoRow] export.click →', { id })
- delete: console.debug('[PoRow] delete.click →', { id })

[Notes]
- Uses ONLY purchase.css classes: p-btn variants, p-chip, and .is-num for right-aligned numbers.
- Table row hover/spacing comes from .p-table rules applied on the parent <table>.
*/