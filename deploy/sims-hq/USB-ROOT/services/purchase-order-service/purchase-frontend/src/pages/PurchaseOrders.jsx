// src/pages/PurchaseOrders.jsx
import React from 'react';
import {
  PURCHASE_BASE,
  createPO,
  confirmPO,
  cancelPO,
  deletePO,
} from '../api.js';

import FiltersBar from '../components/purchaseorders/FiltersBar.jsx';
import PoTable from '../components/purchaseorders/PoTable.jsx';
import ConfirmDialog from '../components/purchaseorders/ConfirmDialog.jsx';
import SupplierPickerModal from '../components/purchaseorders/SupplierPickerModal.jsx';

import usePOQueryState from '../storage/hooks/purchaseorderhooks/usePOQueryState.js';
import usePurchaseOrders from '../storage/hooks/purchaseorderhooks/usePurchaseOrders.js';

export default function PurchaseOrdersPage() {
  // query state (search, date, status, regime, paging, sort)
  const q = usePOQueryState();
  const { rows, total, loading, error, refetch } = usePurchaseOrders(q);

  // create flow
  const [pickSupplierFor, setPickSupplierFor] = React.useState(null); // 'GST' | 'NON_GST' | null

  // action dialog
  const [dialog, setDialog] = React.useState(null);
  // dialog = { type: 'confirm'|'cancel'|'delete', po }

  // --- handlers ------------------------------------------------------------
  const openCreate = (regime) => {
    console.debug('[PO] new clicked → regime:', regime);
    setPickSupplierFor(regime);
  };

  const handleSupplierPicked = async (supplier) => {
    if (!pickSupplierFor) return;
    try {
      console.debug('[PO] create →', { regime: pickSupplierFor, supplier_id: supplier?.id });
      await createPO({
        tax_regime: pickSupplierFor,
        supplier_id: supplier.id,
        supplier_name: supplier.company_name ?? supplier.name ?? '',
      });
      setPickSupplierFor(null);
      await refetch();
      console.info('[PO] create → ok; list reloaded');
    } catch (e) {
      console.error('[PO] create failed:', e);
      alert(e?.message || 'Create failed');
    }
  };

  const handleExport = (po) => {
    const url = `${PURCHASE_BASE}/po/${po.id}/export`;
    console.debug('[PO] export →', url);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleOpen = (po) => {
    // One-page scope: just show a quick summary for now
    console.info('[PO] open (view/edit):', po.id, po.status, po.tax_regime);
    alert(`PO #${po.id}\nStatus: ${po.status.toUpperCase()}\nRegime: ${po.tax_regime}`);
  };

  const runRowAction = async () => {
    if (!dialog?.po) return;
    try {
      if (dialog.type === 'confirm') {
        console.debug('[PO] confirm →', dialog.po.id);
        await confirmPO(dialog.po.id);
      } else if (dialog.type === 'cancel') {
        console.debug('[PO] cancel →', dialog.po.id);
        await cancelPO(dialog.po.id);
      } else if (dialog.type === 'delete') {
        console.debug('[PO] delete →', dialog.po.id);
        await deletePO(dialog.po.id);
      }
      setDialog(null);
      await refetch();
      console.info('[PO] action ok; list reloaded');
    } catch (e) {
      console.error('[PO] action failed:', e);
      alert(e?.message || 'Action failed');
    }
  };

  // --- render --------------------------------------------------------------
 // CHANGE ONLY THE RETURN MARKUP:
return (
  <div className="p-wrap">
    <div className="p-card">
      <h1 className="p-h1">Purchase Orders</h1>
      <p className="p-sub">List & actions (one-page view)</p>
    </div>

    {/* Top filters & actions */}
    <div className="p-card">
      <FiltersBar
        search={q.search}
        onSearch={q.setSearch}
        preset={q.preset}
        onPresetChange={q.setPreset}
        from={q.from}
        to={q.to}
        onCustomRange={(from, to) => { q.setFrom(from); q.setTo(to); q.setPreset('custom'); }}
        status={q.status}
        onStatusChange={q.setStatus}
        regime={q.regime}
        onRegimeChange={q.setRegime}
        onNewGST={() => openCreate('GST')}
        onNewLocal={() => openCreate('NON_GST')}
      />
    </div>

    {/* Table */}
    <div className="p-card">
      <PoTable
        rows={rows}
        loading={loading}
        total={total}
        page={q.page}
        size={q.size}
        sort={q.sort}
        onPageChange={q.setPage}
        onSortChange={q.setSort}
        onOpen={handleOpen}
        onConfirm={(po) => setDialog({ type: 'confirm', po })}
        onCancel={(po) => setDialog({ type: 'cancel', po })}
        onDelete={(po) => setDialog({ type: 'delete', po })}
        onExport={handleExport}
      />
      {error && <div className="p-err">Failed to load: {String(error)}</div>}
    </div>

    {/* Dialogs */}
    {dialog && (
      <ConfirmDialog
        open={!!dialog}
        title={dialog.type === 'confirm' ? 'Confirm order?' : dialog.type === 'cancel' ? 'Cancel order?' : 'Delete draft?'}
        message={dialog.type === 'confirm'
          ? 'This will lock the number and move status to CONFIRMED.'
          : dialog.type === 'cancel'
          ? 'This will mark the order as CANCELLED. You can’t edit afterwards.'
          : 'Draft orders only can be deleted. This action cannot be undone.'}
        confirmText={dialog.type === 'confirm' ? 'Confirm' : dialog.type === 'cancel' ? 'Cancel Order' : 'Delete'}
        confirmTone={dialog.type === 'delete' ? 'destructive' : 'primary'}
        onCancel={() => setDialog(null)}
        onConfirm={runRowAction}
      />
    )}
    {pickSupplierFor && (
      <SupplierPickerModal
        open={!!pickSupplierFor}
        onClose={() => setPickSupplierFor(null)}
        onPick={handleSupplierPicked}
        title={pickSupplierFor === 'GST' ? 'New GST Purchase Order' : 'New Local Purchase (NON_GST)'}
      />
    )}
  </div>
);
}

/*
[Logs]
- New buttons: console.debug('[PO] new clicked → regime:', regime)
- Create call:  console.debug('[PO] create →', { regime, supplier_id })
- Export:       console.debug('[PO] export →', url)
- Row actions:  console.debug('[PO] confirm|cancel|delete →', po.id)
- Success:      console.info('[PO] action ok; list reloaded')
- Errors:       console.error('[PO] create/action failed:', e)

[Notes]
- One-page scope: "View/Edit" shows a quick alert; no separate editor route.
- Create requires supplier (modal). Backend needs supplier_id; we also pass supplier_name snapshot.
- Date presets + custom range wired via usePOQueryState. Presets include:
  7 days, 14 days, 1 month, 3 months, 6 months, 365 days, Custom.
- Export opens backend JSON export in a new tab (replace later with CSV/PDF).
*/