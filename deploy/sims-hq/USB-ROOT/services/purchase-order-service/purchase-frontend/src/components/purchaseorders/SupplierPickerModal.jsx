// src/components/purchaseorders/SupplierPickerModal.jsx
import React, { useEffect, useRef, useState } from 'react';
import { X, Search, Building2, Phone, Mail } from 'lucide-react';
import { listSuppliers, API_ROOT } from '../../api';
import { createPortal } from 'react-dom';


export default function SupplierPickerModal({ open, onClose, onPick, onSelect, title = 'Select Supplier' }) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const debRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    console.debug('[SupplierPicker] modal opened');
    setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    fetchSuppliers(q, page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, page]);

  const fetchSuppliers = async (needle, pg) => {
    setLoading(true);
    setError('');
    try {
      // Primary: use API helper
      const res = await listSuppliers({ q: needle, page: pg, limit, status: 'active' });
      const data = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setRows(data);
      setTotalPages(Number(res?.totalPages || res?.meta?.totalPages || 1) || 1);
    } catch (e) {
      console.warn('[SupplierPicker] listSuppliers() failed, trying fallback /supplier/list', e?.message || e);
      // Fallback: call /supplier/list directly in case the helper targets `/supplier/`
      try {
        const params = new URLSearchParams({ q: needle || '', page: String(pg || 1), limit: String(limit), status: 'active' }).toString();
        const url = `${API_ROOT}/supplier/list?${params}`;
        const r = await fetch(url, { credentials: 'include' });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const j = await r.json();
        const data = Array.isArray(j?.data) ? j.data : Array.isArray(j) ? j : [];
        setRows(data);
        setTotalPages(Number(j?.totalPages || j?.meta?.totalPages || 1) || 1);
        setError('');
      } catch (e2) {
        setError(e2.message || 'Failed to load suppliers');
        setRows([]);
        setTotalPages(1);
      }
    } finally {
      setLoading(false);
    }
  };

  const onChangeQ = (e) => {
    const v = e.target.value;
    setQ(v);
    console.debug('[SupplierPicker] searching:', v);
    setPage(1);
    if (debRef.current) clearTimeout(debRef.current);
    debRef.current = setTimeout(() => fetchSuppliers(v, 1), 300);
  };

  const handleSelect = (row) => {
    if (typeof onPick === 'function') onPick(row);
    else if (typeof onSelect === 'function') onSelect(row);
    if (typeof onClose === 'function') onClose();
  };

  if (!open) return null;

  const modal = (
    <div className="p-modal" style={{ zIndex: 2147483647 }}>
      <div className="p-modal__overlay" onClick={onClose} />

      <div className="p-modal__panel">
        {/* header */}
        <div className="p-modal__header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h3 style={{ fontSize: 14, fontWeight: 600 }}>{title}</h3>
          <button onClick={onClose} className="p-btn p-btn--ghost p-btn--sm" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {/* search */}
        <div className="p-modal__body">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Search size={16} style={{ opacity: 0.6 }} />
            <input
              ref={inputRef}
              value={q}
              onChange={onChangeQ}
              placeholder="Search company, email, city, phone…"
              className="p-input"
            />
          </div>
        </div>

        {/* list */}
        <div className="p-modal__body" style={{ maxHeight: '50vh', overflow: 'auto' }}>
          {loading ? (
            <div className="p-sub" style={{ textAlign: 'center', padding: '28px 8px' }}>Loading suppliers…</div>
          ) : error ? (
            <div className="p-err" style={{ textAlign: 'center', padding: '28px 8px' }}>{error}</div>
          ) : rows.length === 0 ? (
            <div className="p-sub" style={{ textAlign: 'center', padding: '28px 8px' }}>No suppliers found.</div>
          ) : (
            <ul style={{ display: 'grid', gap: 8, padding: 0, margin: 0, listStyle: 'none' }}>
              {rows.map((r) => (
                <li key={r.id}>
                  <button
                    onClick={() => handleSelect(r)}
                    className="p-btn"
                    style={{ width: '100%', justifyContent: 'flex-start', alignItems: 'flex-start' }}
                  >
                    <div style={{ display: 'flex', gap: 12 }}>
                      <div style={{ marginTop: 2, borderRadius: 8, background: 'var(--po-surface)', padding: 6 }}>
                        <Building2 size={16} />
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                          <p className="truncate-1" style={{ fontSize: 14, fontWeight: 600, margin: 0 }}>
                            {r.company_name || r.name || 'Supplier'}
                          </p>
                          <span className="p-kbd">#{r.id}</span>
                        </div>
                        <div style={{ marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: '6px 16px', fontSize: 12, color: 'var(--po-muted)' }}>
                          {r.email && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              <Mail size={14} /> {r.email}
                            </span>
                          )}
                          {r.phone && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              <Phone size={14} /> {r.phone}
                            </span>
                          )}
                          {r.city && <span>{r.city}</span>}
                          {r.country && <span>{r.country}</span>}
                        </div>
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* footer / pager */}
        <div className="p-modal__footer">
          <div className="p-pagination">
            <div className="p-pagination__info">Page {page} of {totalPages}</div>
            <div className="p-pagination__actions">
              <button
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-btn p-btn--ghost p-btn--sm"
              >
                Prev
              </button>
              <button
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-btn p-btn--ghost p-btn--sm"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}

/*
[Changes]
- Tailwind classes → purchase.css classes: p-modal*, p-btn*, p-input, p-kbd, p-pagination*.
- Accepts both onPick (preferred) and onSelect for parent compatibility.
- Added `title` prop (default: "Select Supplier").
[Logs] unchanged.
*/