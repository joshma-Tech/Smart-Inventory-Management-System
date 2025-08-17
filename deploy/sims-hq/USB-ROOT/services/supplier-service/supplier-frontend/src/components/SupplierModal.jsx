// SupplierModal.jsx
import SupplierForm from './SupplierForm.jsx';
import '../styles/supplier.css';

export default function SupplierModal({
  open,
  onClose,
  mode = 'create',     // 'create' | 'edit'
  initial = null,
  onSave,              // async (payload)
  onDelete,            // async () => void   (shown only on edit)
  embedded = false,    // when true, render ONLY the form (no overlay/panel/header/footer)
  panelOnly = false,   // NEW: overlay + panel, but NO header/footer (use when host provides chrome)
}) {
  if (!open) return null;

  const formId = 'supplier-form';

  // Embedded: host fully owns the modal chrome.
  if (embedded) {
    return (
      <SupplierForm
        mode={mode}
        initial={initial}
        onSubmit={onSave}
        onCancel={onClose}
        contentOnly
        formId={formId}
      />
    );
  }

  // Popup panel (with overlay). Header/Footer hidden if panelOnly=true.
  return (
    <div className="um-modal">
      <div className="overlay" onClick={onClose} />

      <div className="panel">
        {/* Header */}
        {!panelOnly && (
          <div className="hd">
            <div className="title">{mode === 'edit' ? 'Edit Supplier' : 'Add Supplier'}</div>
            <div className="actions">
              {mode === 'edit' && onDelete && (
                <button
                  className="um-btn-icon um-btn-trash"
                  onClick={onDelete}
                  title="Delete supplier"
                >
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    <path d="M10 11v6M14 11v6" />
                    <path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
                  </svg>
                </button>
              )}
              <button className="um-btn-icon" onClick={onClose} title="Close">✕</button>
            </div>
          </div>
        )}

        {/* Body (form content only) */}
        <div className="bd">
          <SupplierForm
            mode={mode}
            initial={initial}
            onSubmit={onSave}
            onCancel={onClose}
            contentOnly   // form has no own header/footer
            formId={formId}
          />
        </div>

        {/* Footer */}
        {!panelOnly && (
          <div className="ft">
            <button className="um-save" type="submit" form={formId}>
              {mode === 'edit' ? 'Save Changes' : 'Create Supplier'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}