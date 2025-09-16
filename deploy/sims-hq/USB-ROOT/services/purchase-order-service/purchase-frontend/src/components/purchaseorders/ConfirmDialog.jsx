// src/components/purchaseorders/ConfirmDialog.jsx
import React from 'react';
import { createPortal } from 'react-dom';

export default function ConfirmDialog({
  open = false,
  title = 'Are you sure?',
  message = 'This action cannot be undone.',

  // New prop names (with backward-compat fallbacks)
  confirmText,
  confirmLabel = 'Confirm',
  cancelText,
  cancelLabel = 'Cancel',
  confirmTone, // 'primary' | 'destructive'
  variant = 'primary', // legacy: 'primary' | 'danger'

  loading = false,
  onConfirm,
  onCancel,
  onClose, // called on ESC/backdrop
}) {
  // Resolve props for compatibility
  const _confirmText = confirmText ?? confirmLabel;
  const _cancelText = cancelText ?? cancelLabel;
  const _tone = confirmTone ?? (variant === 'danger' ? 'destructive' : 'primary');

  // Prefer an explicit onClose, but fall back to onCancel for ESC/backdrop
  const handleClose = onClose ?? onCancel;

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        console.debug('[ConfirmDialog] ESC'); // debug
        handleClose?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, handleClose]);

  if (!open) return null;

  const confirmBtnClass = _tone === 'destructive' ? 'p-btn p-btn--danger' : 'p-btn p-btn--primary';

  const modal = (
    <div className="p-modal" style={{ zIndex: 2147483647 }}>
      {/* Backdrop */}
      <div
        className="p-modal__overlay"
        onClick={() => {
          console.debug('[ConfirmDialog] backdrop click'); // debug
          handleClose?.();
        }}
      />

      {/* Panel */}
      <div className="p-modal__panel" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
        <div className="mb-2">
          <h3 id="confirm-title" className="p-modal__title">{title}</h3>
          <p className="p-modal__msg">{message}</p>
        </div>

        <div className="p-modal__actions">
          <button
            type="button"
            className="p-btn"
            onClick={() => {
              console.debug('[ConfirmDialog] cancel'); // debug
              // Fire the semantic cancel callback first
              onCancel?.();
              // Avoid double-calling if onClose and onCancel are the same function
              if (onClose && onClose !== onCancel) onClose();
              if (!onClose) handleClose?.();
            }}
            disabled={loading}
          >
            {_cancelText}
          </button>

          <button
            type="button"
            className={confirmBtnClass}
            onClick={async () => {
              console.debug('[ConfirmDialog] confirm'); // debug
              try {
                await onConfirm?.();
              } finally {
                // Always close the dialog after confirm completes (success/fail)
                handleClose?.();
              }
            }}
            disabled={loading}
          >
            {loading ? 'Working…' : _confirmText}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}

/*
[Logs]
- ESC pressed:     console.debug('[ConfirmDialog] ESC')
- Backdrop click:  console.debug('[ConfirmDialog] backdrop click')
- Cancel clicked:  console.debug('[ConfirmDialog] cancel')
- Confirm clicked: console.debug('[ConfirmDialog] confirm')

[Notes]
- Portaled to document.body to avoid stacking/overflow issues.
- Very high z-index on wrapper to ensure it's above app shell.
- Backward compatible with {confirmLabel, cancelLabel, variant}; preferred props are {confirmText, cancelText, confirmTone}.
*/