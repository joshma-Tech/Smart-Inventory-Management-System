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
 * usePOQueryState
 * Manages PO list filters + paging.
 *
 * Defaults:
 *  - preset: '365d' (Last 365 days)
 *  - status: 'OPEN' (client-side open = draft + confirmed)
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

  // Update from/to automatically when a non-custom preset is selected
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

  // Explicitly set a custom range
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
    setFrom('');
    setTo('');
  }, []);

  // Map UI state to backend query params
  const apiParams = useMemo(() => {
    const params = {
      page,
      size,
      from: from || undefined,
      to: to || undefined,
      q: search || undefined,
      supplier_id: supplierId || undefined,
    };

    // If status is specific and not OPEN/ALL, send lowercase server value
    if (status && status !== 'ALL' && status !== 'OPEN') {
      params.status = status.toLowerCase(); // 'draft' | 'confirmed' | 'cancelled'
    }

    // Regime mapping for server: LOCAL -> NON_GST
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
    search,
    supplierId,
    status,
    regime,
    preset,
    from,
    to,
    page,
    size,

    // setters
    setSearch,
    setSupplierId,
    setStatus,
    setRegime,
    setPreset,
    setCustomRange,
    setFrom,
    setTo,
    setPage,
    setSize,
    resetFilters,

    // derived / API
    apiParams,
    ...derived,
  };
}