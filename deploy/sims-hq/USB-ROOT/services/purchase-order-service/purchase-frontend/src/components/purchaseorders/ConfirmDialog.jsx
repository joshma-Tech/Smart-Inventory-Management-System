// src/components/purchaseorders/ConfirmDialog.jsx
import React from 'react';

export default function ConfirmDialog({
  open = false,
  title = 'Are you sure?',
  message = 'This action cannot be undone.',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary', // 'primary' | 'danger'
  loading = false,
  onConfirm,
  onCancel,
  onClose,             // called on ESC/backdrop
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        console.debug('[ConfirmDialog] ESC'); // debug
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const confirmCls =
    variant === 'danger'
      ? 'bg-red-600 hover:bg-red-700 focus:ring-red-600'
      : 'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-600';

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40"
        onClick={() => {
          console.debug('[ConfirmDialog] backdrop click'); // debug
          onClose?.();
        }}
      />
      {/* Panel */}
      <div className="relative z-10 w-full max-w-md rounded-xl bg-white p-5 shadow-lg ring-1 ring-black/5">
        <div className="mb-3">
          <h3 className="text-base font-semibold text-gray-900">{title}</h3>
          <p className="mt-1 text-sm text-gray-600">{message}</p>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            className="px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
            onClick={() => {
              console.debug('[ConfirmDialog] cancel'); // debug
              onCancel?.();
              onClose?.();
            }}
            disabled={loading}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`px-4 py-2 rounded-lg text-white focus:outline-none focus:ring-2 ${confirmCls} disabled:opacity-60`}
            onClick={async () => {
              console.debug('[ConfirmDialog] confirm'); // debug
              try { await onConfirm?.(); } finally { onClose?.(); }
            }}
            disabled={loading}
          >
            {loading ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/*
[Logs]
- ESC pressed:     console.debug('[ConfirmDialog] ESC')
- Backdrop click:  console.debug('[ConfirmDialog] backdrop click')
- Cancel clicked:  console.debug('[ConfirmDialog] cancel')
- Confirm clicked: console.debug('[ConfirmDialog] confirm')

[Notes]
- Minimal headless modal; parent owns "open" state.
- variant="danger" gives red confirm button for destructive actions.
*/