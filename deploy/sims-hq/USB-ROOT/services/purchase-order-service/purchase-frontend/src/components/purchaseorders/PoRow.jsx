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
      ? <span className="ml-2 inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-200">Local</span>
      : <span className="ml-2 inline-flex items-center rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-200">GST</span>;

  return (
    <tr className={classNames('hover:bg-gray-50/70')}>
      <td className="px-4 py-3 align-middle text-gray-900">{date}</td>
      <td className="px-4 py-3 align-middle">
        <div className="flex items-center gap-2">
          <span className={classNames('font-medium', number === '—' ? 'text-gray-400' : 'text-gray-900')}>
            {number}
          </span>
          {regimeChip}
        </div>
      </td>
      <td className="px-4 py-3 align-middle text-gray-900">{supplier}</td>
      <td className="px-4 py-3 align-middle text-gray-900">{validTill}</td>
      <td className="px-4 py-3 align-middle text-right tabular-nums text-gray-900">{amount}</td>
      <td className="px-4 py-3 align-middle">
        <StatusBadge status={status} />
      </td>
      <td className="px-3 py-3 align-middle">
        <div className="flex items-center justify-end gap-1">
          {/* View / Edit */}
          <button
            type="button"
            onClick={() => {
              console.debug('[PoRow] open →', { id, status, canEdit }); // debug
              onOpen?.(raw ?? { id });
            }}
            className={classNames(
              'inline-flex items-center rounded-md px-2.5 py-1.5 text-xs font-medium ring-1',
              canEdit
                ? 'bg-white text-gray-900 ring-gray-300 hover:bg-gray-50'
                : 'bg-white text-gray-700 ring-gray-300 hover:bg-gray-50'
            )}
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
            className={classNames(
              'inline-flex items-center rounded-md px-2.5 py-1.5 text-xs font-semibold ring-1',
              canConfirm
                ? 'bg-emerald-600 text-white ring-emerald-600 hover:bg-emerald-700'
                : 'bg-gray-100 text-gray-400 ring-gray-200 cursor-not-allowed'
            )}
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
            className={classNames(
              'inline-flex items-center rounded-md px-2.5 py-1.5 text-xs font-medium ring-1',
              (!canCancel || isCancelled)
                ? 'bg-gray-100 text-gray-400 ring-gray-200 cursor-not-allowed'
                : 'bg-white text-orange-700 ring-orange-300 hover:bg-orange-50'
            )}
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
            className="inline-flex items-center rounded-md px-2.5 py-1.5 text-xs font-medium bg-white text-gray-900 ring-1 ring-gray-300 hover:bg-gray-50"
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
            className={classNames(
              'inline-flex items-center rounded-md px-2.5 py-1.5 text-xs font-semibold ring-1',
              canDelete
                ? 'bg-red-600 text-white ring-red-600 hover:bg-red-700'
                : 'bg-gray-100 text-gray-400 ring-gray-200 cursor-not-allowed'
            )}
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

[Rules enforced in UI]
- Draft:   View/Edit, Confirm, Cancel, Export, Delete enabled.
- Confirmed: View, Cancel, Export enabled; Confirm/Delete disabled.
- Cancelled/Expired: View, Export enabled; others disabled as applicable.
- Regime chip shows GST or Local (NON_GST).
*/