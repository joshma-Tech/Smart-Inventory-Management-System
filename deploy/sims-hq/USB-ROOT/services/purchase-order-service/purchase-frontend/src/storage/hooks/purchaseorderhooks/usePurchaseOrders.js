// src/storage/hooks/purchaseorderhooks/usePurchaseOrders.js
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import usePOQueryState from './usePOQueryState.js';
import {
  listPOs,
  confirmPO,
  cancelPO,
  deletePO,
} from '../../../api.js';

/**
 * Fetches PO list using usePOQueryState and exposes row actions.
 * - Honors "OPEN" locally (filters draft+confirmed on the fetched page).
 * - Refetches on filter/pagination change.
 */
export default function usePurchaseOrders(initialQuery = {}) {
  const qs = usePOQueryState(initialQuery);
  const { apiParams, isOpenMode } = qs;

  const [rows, setRows] = useState([]);
  const [pageMeta, setPageMeta] = useState({ page: 1, size: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const abortRef = useRef(null);

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError(null);

    // Abort previous in-flight
    if (abortRef.current) abortRef.current.abort();
    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const res = await listPOs({ ...apiParams, signal: ac.signal });
      // Backend returns: { page, size, total, data }
      const serverRows = Array.isArray(res?.data) ? res.data : [];
      const filtered = isOpenMode
        ? serverRows.filter(r => r?.status === 'draft' || r?.status === 'confirmed')
        : serverRows;

      setRows(filtered);
      setPageMeta({
        page: Number(res?.page) || apiParams.page || 1,
        size: Number(res?.size) || apiParams.size || 20,
        total: Number(res?.total) || 0,
        totalPages: Math.max(1, Math.ceil((Number(res?.total) || 0) / (Number(res?.size) || 20))),
      });
    } catch (e) {
      if (e.name !== 'AbortError') setError(e);
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }, [apiParams, isOpenMode]);

  useEffect(() => {
    fetchList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchList]);

  const refresh = useCallback(() => {
    fetchList();
  }, [fetchList]);

  // Row actions (re-fetch after)
  const doConfirm = useCallback(async (id) => {
    await confirmPO(id);
    await fetchList();
  }, [fetchList]);

  const doCancel = useCallback(async (id) => {
    await cancelPO(id);
    await fetchList();
  }, [fetchList]);

  const doDelete = useCallback(async (id) => {
    await deletePO(id);
    // If last item on page removed, move back a page when possible
    if (rows.length === 1 && qs.page > 1) qs.setPage(qs.page - 1);
    await fetchList();
  }, [fetchList, rows.length, qs]);

  const state = useMemo(() => ({
    rows,
    loading,
    error,
    ...pageMeta,
  }), [rows, loading, error, pageMeta]);

  return {
    // table state
    ...state,
    // filters/pagination (bubble up for UI controls)
    query: qs,
    // helpers
    refresh,
    actions: {
      confirm: doConfirm,
      cancel: doCancel,
      remove: doDelete,
    },
  };
}

/* ============================================================================
usePurchaseOrders — data + actions for the PO table (list view).

Input:
  initialQuery? → forwarded to usePOQueryState().

Returns:
  rows, loading, error,
  page, size, total, totalPages,
  query: (all state & setters from usePOQueryState),
  refresh(): refetch list,
  actions: { confirm(id), cancel(id), remove(id) }.

Behavior:
  • Auto-fetch via listPOs(query.apiParams) on any filter/pagination change.
  • If query.status === 'OPEN', rows are filtered client-side to draft+confirmed.
  • In-flight fetches are aborted on rapid changes (AbortController).
  • After delete, if it was the last row on the page, steps back a page when possible.
=========================================================================== */