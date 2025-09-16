// src/storage/hooks/purchaseorderhooks/usePurchaseOrders.js
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import usePOQueryState from './usePOQueryState.js';
import {
  listPOs as apiListPOs,
  confirmPO as apiConfirmPO,
  cancelPO as apiCancelPO,
  deletePO as apiDeletePO,
} from '../../../api.js';

/**
 * usePurchaseOrders
 * - Accepts either: initialQuery (object) OR an object with { filters, paging }.
 * - Returns: purchaseOrders, loading, error, page, size, total, totalPages,
 *   confirmPO(id), cancelPO(id), deletePO(id), refresh(), query (usePOQueryState object)
 */
export default function usePurchaseOrders(initialQuery = {}) {
  // allow caller to pass { filters, paging } from elsewhere
  const initial =
    initialQuery && (initialQuery.filters || initialQuery.paging)
      ? { ...(initialQuery.filters || {}), ...(initialQuery.paging || {}) }
      : initialQuery || {};

  const qs = usePOQueryState(initial);
  const { apiParams, isOpenMode } = qs;

  const [rows, setRows] = useState([]);
  const [pageMeta, setPageMeta] = useState({ page: 1, size: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const abortRef = useRef(null);

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError(null);

    // Abort previous
    if (abortRef.current) abortRef.current.abort();
    const ac = new AbortController();
    abortRef.current = ac;

    try {
      // apiListPOs expects params; it supports signal via options in your api helper,
      // but to be safe we pass signal inside params if listPOs accepts it.
      const res = await apiListPOs({ ...apiParams, signal: ac.signal });

      // typical backend shape: { page, size, total, data }
      const serverRows = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      const filtered = isOpenMode
        ? serverRows.filter((r) => r?.status === 'draft' || r?.status === 'confirmed')
        : serverRows;

      setRows(filtered);

      const pageNum = Number(res?.page) || Number(apiParams?.page) || 1;
      const sizeNum = Number(res?.size) || Number(apiParams?.size) || 20;
      const totalNum = Number(res?.total) || 0;
      const totalPages = Math.max(1, Math.ceil(totalNum / Math.max(1, sizeNum)));

      setPageMeta({
        page: pageNum,
        size: sizeNum,
        total: totalNum,
        totalPages,
      });
    } catch (e) {
      if (e?.name !== 'AbortError') {
        setError(e);
        console.error('usePurchaseOrders: fetchList error', e);
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }, [apiParams, isOpenMode]);

  // fetch on mount + whenever apiParams changes
  useEffect(() => {
    fetchList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchList]);

  const refresh = useCallback(() => {
    fetchList();
  }, [fetchList]);

  // actions
  const confirmPO = useCallback(
    async (id) => {
      if (!id) throw new Error('id required');
      await apiConfirmPO(id);
      await fetchList();
    },
    [fetchList]
  );

  const cancelPO = useCallback(
    async (id) => {
      if (!id) throw new Error('id required');
      await apiCancelPO(id);
      await fetchList();
    },
    [fetchList]
  );

  const deletePO = useCallback(
    async (id) => {
      if (!id) throw new Error('id required');
      await apiDeletePO(id);
      // if we removed the last item on page and page > 1, step back
      if (rows.length === 1 && qs.page > 1) {
        qs.setPage(qs.page - 1);
      }
      await fetchList();
    },
    [fetchList, rows.length, qs]
  );

  const result = useMemo(
    () => ({
      purchaseOrders: rows,
      loading,
      error,
      page: pageMeta.page,
      size: pageMeta.size,
      total: pageMeta.total,
      totalPages: pageMeta.totalPages,
      // actions aligned with PurchaseOrdersList.jsx usage
      confirmPO,
      cancelPO,
      deletePO,
      refresh,
      query: qs,
    }),
    [rows, loading, error, pageMeta, confirmPO, cancelPO, deletePO, refresh, qs]
  );

  return result;
}