// src/storage/hooks/purchaseorderhooks/usePOQueryState.js
import { useCallback, useEffect, useMemo, useState } from 'react';

/** Local YYYY-MM-DD (no timezone shift) */
function ymd(d = new Date()) {
  const dt = new Date(d);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Subtract N days (inclusive window: e.g., 7d → today back to today-6) */
function minusDays(days) {
  const d = new Date();
  d.setDate(d.getDate() - Math.max(0, days - 1));
  return d;
}

/** Subtract N months (keeps day, clamps by month length) */
function minusMonths(months) {
  const d = new Date();
  const day = d.getDate();
  d.setMonth(d.getMonth() - months);
  // Handle month-end rollover
  if (d.getDate() !== day) d.setDate(0);
  return d;
}

/**
 * Manages PO list filters + pagination in one place.
 * Defaults:
 *  - preset: '365d' (Last 365 days)
 *  - status: 'OPEN' (draft+confirmed client-side)
 *  - regime: 'ALL'
 *  - page: 1, size: 20
 */
export default function usePOQueryState(initial = {}) {
  const [search, setSearch] = useState(initial.search ?? '');
  const [supplierId, setSupplierId] = useState(initial.supplierId ?? '');
  const [status, setStatus] = useState(initial.status ?? 'OPEN'); // OPEN | DRAFT | CONFIRMED | CANCELLED | ALL
  const [regime, setRegime] = useState(initial.regime ?? 'ALL');  // ALL | GST | LOCAL
  const [preset, setPreset] = useState(initial.preset ?? '365d'); // 7d | 14d | 1m | 3m | 6m | 365d | custom
  const [from, setFrom] = useState(initial.from || '');
  const [to, setTo] = useState(initial.to || '');
  const [page, setPage] = useState(initial.page ?? 1);
  const [size, setSize] = useState(initial.size ?? 20);

  // Whenever a non-custom preset changes, update from/to
  useEffect(() => {
    if (preset === 'custom') return;
    let start;
    switch (preset) {
      case '7d':   start = minusDays(7); break;
      case '14d':  start = minusDays(14); break;
      case '1m':   start = minusMonths(1); break;
      case '3m':   start = minusMonths(3); break;
      case '6m':   start = minusMonths(6); break;
      case '365d':
      default:     start = minusDays(365); break;
    }
    setFrom(ymd(start));
    setTo(ymd(new Date()));
  }, [preset]);

  const setCustomRange = useCallback((fromStr, toStr) => {
    setPreset('custom');
    setFrom(fromStr ? String(fromStr) : '');
    setTo(toStr ? String(toStr) : '');
  }, []);

  const resetFilters = useCallback(() => {
    setSearch('');
    setSupplierId('');
    setStatus('OPEN');
    setRegime('ALL');
    setPreset('365d');
    setPage(1);
    setSize(20);
  }, []);

  // Map UI state to backend query params
  const apiParams = useMemo(() => {
    const params = {
      page,
      size,
      from: from || undefined,
      to: to || undefined,
      q: search || undefined,            // backend may ignore 'q'; harmless to send
      supplier_id: supplierId || undefined,
    };

    // status → exact match for server; "OPEN" must NOT be sent (would 0-match)
    if (status && status !== 'ALL' && status !== 'OPEN') {
      params.status = status.toLowerCase(); // draft | confirmed | cancelled
    }

    // regime → GST | NON_GST
    if (regime === 'GST') params.tax_regime = 'GST';
    if (regime === 'LOCAL') params.tax_regime = 'NON_GST';

    return params;
  }, [page, size, from, to, search, supplierId, status, regime]);

  const derived = useMemo(() => ({
    isOpenMode: status === 'OPEN',
    hasCustomRange: preset === 'custom',
    rangeLabel:
      preset === 'custom' && from && to
        ? `${from} → ${to}`
        : preset,
  }), [status, preset, from, to]);

  return {
    // state
    search, supplierId, status, regime, preset, from, to, page, size,
    // setters
    setSearch, setSupplierId, setStatus, setRegime, setPreset, setCustomRange, setFrom, setTo,
    setPage, setSize, resetFilters,
    // derived / for API
    apiParams,
    ...derived,
  };
}

/* ============================================================================
usePOQueryState — manages filters & pagination for Purchase Orders list.

Defaults:
  preset='365d', status='OPEN', regime='ALL', page=1, size=20.

State:
  search, supplierId,
  status: 'OPEN' | 'DRAFT' | 'CONFIRMED' | 'CANCELLED' | 'ALL',
  regime: 'ALL' | 'GST' | 'LOCAL',
  preset: '7d' | '14d' | '1m' | '3m' | '6m' | '365d' | 'custom',
  from (YYYY-MM-DD), to (YYYY-MM-DD),
  page, size.

Setters:
  setSearch, setSupplierId, setStatus, setRegime, setPreset, setCustomRange(from,to),
  setFrom, setTo, setPage, setSize, resetFilters().

Derived:
  apiParams → maps to backend: { page, size, from?, to?, status?, tax_regime?, supplier_id?, q? }
  isOpenMode (true when status==='OPEN' → client-side filter draft+confirmed)
  hasCustomRange, rangeLabel.

Notes:
  • Non-custom presets auto-update {from,to}.
  • regime 'LOCAL' → tax_regime='NON_GST' for server.
=========================================================================== */