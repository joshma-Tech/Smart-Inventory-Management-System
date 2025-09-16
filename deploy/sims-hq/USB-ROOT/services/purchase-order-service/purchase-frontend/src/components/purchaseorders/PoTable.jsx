// src/components/purchaseorders/PoTable.jsx
import React from 'react';
import PoRow from './PoRow.jsx';
import EmptyState from './EmptyState.jsx';
import Pagination from './Pagination.jsx';

function classNames(...xs) {
  return xs.filter(Boolean).join(' ');
}

function formatDate(d) {
  if (!d) return '—';
  try {
    const dt = new Date(d);
    return dt.toLocaleDateString();
  } catch {
    return '—';
  }
}

function formatINR(n) {
  if (n == null) return '—';
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(n));
  } catch {
    return String(n);
  }
}

function getPoDisplayNumber(po) {
  if (po?.status !== 'confirmed') return '—';
  if (String(po?.tax_regime).toUpperCase() === 'NON_GST') {
    return po?.local_purchase_po_number || 'LP-—';
  }
  return po?.po_number_code || 'PO-—';
}

export default function PoTable({
  rows = [],
  loading = false,
  total = 0,
  page = 1,
  size = 20,
  sort = 'created_at:desc',
  onPageChange,
  onSortChange,
  // row action handlers (all optional; PoRow will guard)
  onOpen,        // (po) → view/edit
  onConfirm,     // (po)
  onCancel,      // (po)
  onDelete,      // (po)
  onExport,      // (po)
  // creation actions (bubbled up so EmptyState can trigger them)
  onNewGST,
  onNewLocal,
}) {
  const [sortField, sortDir] = React.useMemo(() => {
    const [f = 'created_at', d = 'desc'] = String(sort || '').split(':');
    return [f, d];
  }, [sort]);

  const toggleSort = (field) => {
    const nextDir = sortField === field && sortDir === 'asc' ? 'desc' : 'asc';
    const next = `${field}:${nextDir}`;
    console.debug('[PoTable] sort change →', next);
    onSortChange?.(next);
  };

  const totalPages = Math.max(1, Math.ceil((total || 0) / Math.max(1, size)));

  if (!loading && (!rows || rows.length === 0)) {
    return <EmptyState onNewGST={onNewGST} onNewLocal={onNewLocal} />;
  }

  return (
    <div className="p-card">
      <div className="p-scroll">
        <table className="p-table">
          <thead>
            <tr>
              <th style={{ width: '11rem' }}>
                <button
                  type="button"
                  onClick={() => toggleSort('po_date')}
                  className="p-btn-link-sort"
                  title="Sort by date"
                >
                  Date
                  <SortIcon active={sortField === 'po_date'} dir={sortField === 'po_date' ? sortDir : undefined} />
                </button>
              </th>
              <th style={{ width: '12rem' }}>PO Number</th>
              <th style={{ minWidth: '14rem' }}>Supplier / Party</th>
              <th style={{ width: '10rem' }}>Valid Till</th>
              <th style={{ width: '10rem', textAlign: 'right' }}>
                <button
                  type="button"
                  onClick={() => toggleSort('grand_total')}
                  className="p-btn-link-sort"
                  title="Sort by amount"
                >
                  Amount
                  <SortIcon active={sortField === 'grand_total'} dir={sortField === 'grand_total' ? sortDir : undefined} />
                </button>
              </th>
              <th style={{ width: '10rem' }}>Status</th>
              <th style={{ width: '8rem', textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading && Array.from({ length: Math.min(5, size) }).map((_, i) => (
              <tr key={`sk-${i}`}>
                <td><div className="p-skel" style={{ height: 16, width: 96 }} /></td>
                <td><div className="p-skel" style={{ height: 16, width: 112 }} /></td>
                <td><div className="p-skel" style={{ height: 16, width: 220 }} /></td>
                <td><div className="p-skel" style={{ height: 16, width: 96 }} /></td>
                <td style={{ textAlign: 'right' }}><div className="p-skel" style={{ height: 16, width: 80, marginLeft: 'auto' }} /></td>
                <td><div className="p-skel" style={{ height: 16, width: 80 }} /></td>
                <td style={{ textAlign: 'right' }}><div className="p-skel" style={{ height: 28, width: 64, marginLeft: 'auto' }} /></td>
              </tr>
            ))}

            {!loading && rows.map((po) => (
              <PoRow
                key={po.id}
                id={po.id}
                date={formatDate(po.po_date || po.created_at)}
                number={getPoDisplayNumber(po)}
                supplier={po.supplier_name || '—'}
                validTill={formatDate(po.valid_till)}
                amount={formatINR(po.grand_total)}
                status={po.status}
                regime={String(po.tax_regime || '').toUpperCase() || 'GST'}
                raw={po}
                onOpen={() => onOpen?.(po)}
                onConfirm={() => onConfirm?.(po)}
                onCancel={() => onCancel?.(po)}
                onDelete={() => onDelete?.(po)}
                onExport={() => onExport?.(po)}
              />
            ))}
          </tbody>
        </table>
      </div>

      <div className="p-card-section">
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={(p) => {
            console.debug('[PoTable] page change →', p);
            onPageChange?.(p);
          }}
        />
      </div>
    </div>
  );
}

function SortIcon({ active, dir }) {
  const opacity = active ? 1 : 0.4;
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 20 20"
      fill="currentColor"
      style={{ opacity, transition: 'opacity .15s ease' }}
      aria-hidden="true"
    >
      {dir === 'asc' ? (
        <path d="M10 5l4 4H6l4-4zm0 10l-4-4h8l-4 4z" />
      ) : (
        <path d="M10 15l-4-4h8l-4 4zm0-10l4 4H6l4-4z" />
      )}
    </svg>
  );
}

/*
[Logs]
- Sorting: console.debug('[PoTable] sort change →', next)
- Paging:  console.debug('[PoTable] page change →', p)

[Notes]
- Uses purchase.css classes: p-card, p-scroll, p-table, p-skel, p-btn-link-sort, p-card-section.
- Number uses po.po_number_code (GST) or local_purchase_po_number (NON_GST) when confirmed.
- Amount shown as INR; dates are locale-formatted.
- Actions delegated to PoRow via handlers.
*/