// src/pages/PurchaseOrdersList.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
 import {
   Search, CalendarRange, Filter, PlusCircle, ClipboardList,
   MoreVertical, Pencil, CheckCircle2, XCircle, FileDown, Copy, Trash2
 } from 'lucide-react';
import { PURCHASE_BASE, listPOs, confirmPO, cancelPO, deletePO } from '../api.js';

const DATE_PRESETS = [
  { key: '7d', label: 'Last 7 days', days: 7 },
  { key: '14d', label: 'Last 14 days', days: 14 },
  { key: '1m', label: 'Last 1 month', days: 30 },
  { key: '3m', label: 'Last 3 months', days: 90 },
  { key: '6m', label: 'Last 6 months', days: 180 },
  { key: '365d', label: 'Last 365 days', days: 365 },
  { key: 'custom', label: 'Custom' },
];

function formatDate(d) { if (!d) return '—'; try { return new Date(d).toLocaleDateString(); } catch { return '—'; } }
function formatINR(n) { if (n == null) return '—'; try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(n)); } catch { return String(n); } }
function makeRangeFromDays(days) { const to = new Date(); const from = new Date(); from.setDate(from.getDate() - (days - 1)); const fmt = (x) => x.toISOString().slice(0,10); return { from: fmt(from), to: fmt(to) }; }

export default function PurchaseOrdersList() {
  const navigate = useNavigate();
  const ABS_BASE = '/purchase/orders';




  // filters
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef(null);

  const [preset, setPreset] = useState('365d');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [status, setStatus] = useState('open');
  const [regime, setRegime] = useState('all');

  // table
  const [rows, setRows] = useState([]);
  const [menuFor, setMenuFor] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [size] = useState(20);
  const [total, setTotal] = useState(0);

  // custom date popup (positioned under date control)
  const [customOpen, setCustomOpen] = useState(false);
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const dateControlRef = useRef(null);
  const [customPos, setCustomPos] = useState({ left: 0, top: 0, width: 360 });

  const totalPages = Math.max(1, Math.ceil((total || 0) / size));

  const apiParams = useMemo(() => {
    const p = { page, size, from: from || undefined, to: to || undefined, q: search || undefined };
    if (status && status !== 'open' && status !== 'all') p.status = status;
    if (regime === 'GST') p.tax_regime = 'GST';
    if (regime === 'NON_GST' || regime === 'LOCAL') p.tax_regime = 'NON_GST';
    return p;
  }, [page, size, from, to, search, status, regime]);

  const fetchList = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      if (typeof listPOs === 'function') {
        const res = await listPOs(apiParams);
        const data = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        const serverTotal = Number(res?.total ?? (Array.isArray(res) ? res.length : 0));
        const filtered = status === 'open' ? data.filter(r => r?.status === 'draft' || r?.status === 'confirmed') : data;
        setRows(filtered); setTotal(serverTotal);
      } else { setRows([]); setTotal(0); }
    } catch (e) { console.error('list fetch failed', e); setError(e?.message || String(e)); setRows([]); setTotal(0); }
    finally { setLoading(false); }
  }, [apiParams, status]);

  // compute popup pos directly under date control
  const openCustomBelowDate = () => {
    const el = dateControlRef.current;
    if (el && el.getBoundingClientRect) {
      const r = el.getBoundingClientRect();
      setCustomPos({ left: Math.max(8, r.left), top: r.bottom + 6, width: Math.max(320, r.width) });
    } else {
      setCustomPos({ left: window.innerWidth / 2 - 180, top: 150, width: 360 });
    }
    setCustomFrom(from || ''); setCustomTo(to || '');
    setCustomOpen(true);
  };
function StatusBadge({ value }) {
  const s = String(value || '').toLowerCase();
  const map = {
    draft:     { bg: '#FFF7E6', text: '#D97706' }, // yellow
    confirmed: { bg: '#ECFDF5', text: '#047857' }, // green
    cancelled: { bg: '#FEF2F2', text: '#B91C1C' }, // red
  };
  const { bg, text } = map[s] || { bg: '#EEF2FF', text: '#4F46E5' };

  return (
    <span
      style={{
        display: 'inline-block',
        padding: '6px 10px',
        borderRadius: 10,
        fontWeight: 700,
        lineHeight: 1,
        background: bg,
        color: text,
      }}
    >
      {s.charAt(0).toUpperCase() + s.slice(1)}
    </span>
  );
}




  useEffect(() => {
    if (preset !== 'custom') {
      const p = DATE_PRESETS.find(d => d.key === preset);
      if (p && p.days) { const r = makeRangeFromDays(p.days); setFrom(r.from); setTo(r.to); }
      setCustomOpen(false);
    } else {
      // auto-open popup just under the dropdown
      openCustomBelowDate();
    }
    setPage(1);
  }, [preset]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { fetchList(); }, [fetchList, page]);
   useEffect(() => {
   const close = () => setMenuFor(null);
   window.addEventListener('click', close);
   window.addEventListener('scroll', close, true);
   return () => { window.removeEventListener('click', close); window.removeEventListener('scroll', close, true); };
 }, []);
  useEffect(() => { if (searchOpen) setTimeout(() => searchInputRef.current?.focus(), 40); }, [searchOpen]);

  const handlePresetClick = (key) => setPreset(key);
  const openCreateGST = () => navigate(`${ABS_BASE}/new/gst`);
  const openCreateLocal = () => navigate(`${ABS_BASE}/new/local`);
  const openEdit = (po) => navigate(`${ABS_BASE}/${po.id}`);
  const handleDuplicate = (po) => navigate(`${ABS_BASE}/${po.id}?duplicate=1`);
  const handleExport = (po) => { const base = typeof PURCHASE_BASE === 'string' ? PURCHASE_BASE : '/api/purchase'; window.open(`${base}/${po.id}/export`, '_blank'); };

  async function handleConfirm(po) { if (!confirm(`Confirm purchase order ${po.id}?`)) return;
    if (typeof confirmPO === 'function') { try { await confirmPO(po.id); await fetchList(); alert('Confirmed'); } catch (e) { alert('Confirm failed: ' + (e?.message || e)); } }
    else alert('Confirm API not available.'); }
  async function handleCancel(po) { if (!confirm(`Cancel purchase order ${po.id}?`)) return;
    if (typeof cancelPO === 'function') { try { await cancelPO(po.id); await fetchList(); alert('Cancelled'); } catch (e) { alert('Cancel failed: ' + (e?.message || e)); } }
    else alert('Cancel API not available.'); }
  async function handleDelete(po) { if (!confirm(`Delete draft ${po.id}? This cannot be undone.`)) return;
    if (typeof deletePO === 'function') { try { await deletePO(po.id); await fetchList(); alert('Deleted'); } catch (e) { alert('Delete failed: ' + (e?.message || e)); } }
    else alert('Delete API not available.'); }

  const applyCustomRange = () => {
    if (!customFrom || !customTo) { alert('Select both dates'); return; }
    setFrom(customFrom); setTo(customTo); setPreset('custom'); setCustomOpen(false); setPage(1);
  };

  // styles
  const S = {
    page: { padding: 20, fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial', color: '#111827' },
    headerRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
    title: { fontSize: 28, fontWeight: 800 }, // bigger title
    topBar: { display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 },
    iconBox: { width: 44, height: 44, borderRadius: 8, border: '1px solid #E6E9EE', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff', cursor: 'pointer' },
    selectBox: { display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff', minWidth: 220 },
    presetCenter: { display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' },
    // equal height for all top-right buttons
    createPrimary: { background: '#4F46E5', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: 8, cursor: 'pointer', fontWeight: 700, height: 44 },
    createGhost: { background: '#fff', color: '#111827', border: '1px solid #E6E9EE', padding: '10px 18px', borderRadius: 8, cursor: 'pointer', fontWeight: 700, height: 44 },

    tableCard: { border: '1px solid #E6E9EE', borderRadius: 8, overflow: 'hidden', background: '#fff' },
    tableWrap: { overflowX: 'auto' },
    table: { width: '100%', borderCollapse: 'separate', borderSpacing: 0, minWidth: 900 },
    
    
       thead: { background: '#F3F4F6' },
    th: {
      padding: '12px 16px',
      textAlign: 'left',
      borderBottom: '1px solid #D7DEE8',         // darker
      borderRight: '1px solid #D7DEE8',          // vertical lines in header
      fontWeight: 700, color: '#111827'
    },
    td: {
      padding: '12px 16px',
      borderBottom: '1px solid #D7DEE8',
      borderRight: '1px solid #D7DEE8'           // vertical lines in body
    },
    actionCell: { position: 'relative', padding: '0 10px', textAlign: 'right' },
    dotBtn: {
      width: 28, height: 28,                     // smaller button
      borderRadius: 8, border: '1px solid #E1E6EF',
      background: '#fff', cursor: 'pointer',
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
    },
    
    menu: {
      position: 'absolute', right: 16, top: 42, zIndex: 10,
      width: 200, background: '#fff', border: '1px solid #E6E9EE', borderRadius: 10,
      boxShadow: '0 10px 30px rgba(2,6,23,0.12)', padding: 6
    },
    menuItem: { display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '10px 10px', borderRadius: 8, border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left' },
    menuDanger: { color: '#b91c1c' },

    emptyWrapper: { padding: '3.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 },
    emptyIconBox: { width: 64, height: 64, borderRadius: 10, background: '#FBFBFD', border: '1px solid #EEF2F7', display: 'flex', alignItems: 'center', justifyContent: 'center' },
    emptyTitle: { fontSize: 16, fontWeight: 700, color: '#111827' },
    emptySub: { color: '#6B7280' },
    emptyButtons: { display: 'flex', gap: 12, marginTop: 12 },

    pager: { display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', padding: 12 },
    pagerBtn: { padding: '8px 10px', borderRadius: 6, border: '1px solid #E6E9EE', background: '#fff', cursor: 'pointer' },
  };

  return (
    <div style={S.page}>
      <div style={S.headerRow}>
        <div style={S.title}>Purchase Orders</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
    
        </div>
      </div>

      {/* top bar */}
      <div style={S.topBar}>
        {/* Search icon + expanding input */}
        <div style={S.iconBox} onClick={() => setSearchOpen(s => !s)} title="Search">
          <Search size={18} color="#6B7280" />
        </div>
        {searchOpen && (
          <div style={{ minWidth: 420 }}>
            <input
              ref={searchInputRef}
              placeholder="Search PO / LP number, bill number, supplier name or phone..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              style={{ width: '420px', padding: '10px 12px', borderRadius: 8, border: '1px solid #E6E9EE' }}
            />
          </div>
        )}

        {/* Date range (popup opens under this) */}
        <div style={S.presetCenter} ref={dateControlRef}>
          <CalendarRange size={18} color="#6B7280" />
          <select
            aria-label="Date range"
            value={preset}
            onChange={(e) => handlePresetClick(e.target.value)}
            style={{ border: 'none', outline: 'none', fontSize: 14, background: 'transparent', minWidth: 180 }}
          >
            {DATE_PRESETS.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>

          {preset === 'custom' && (
            <button
              onClick={openCustomBelowDate}
              style={{ marginLeft: 8, padding: '6px 8px', borderRadius: 6, border: '1px solid #E6E9EE', background: '#fff', cursor: 'pointer' }}
            >
              {from && to ? `${from} → ${to}` : 'Select range'}
            </button>
          )}
        </div>

        {/* Filters */}
        <div style={S.selectBox}>
          <Filter size={14} color="#6B7280" />
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} style={{ border: 'none', outline: 'none', background: 'transparent', minWidth: 160 }}>
            <option value="open">Show Open Orders</option>
            <option value="draft">Draft</option>
            <option value="confirmed">Confirmed</option>
            <option value="cancelled">Cancelled</option>
            <option value="all">All</option>
          </select>
        </div>

        <div style={S.selectBox}>
          <CalendarRange size={14} color="#6B7280" />
          <select value={regime} onChange={(e) => { setRegime(e.target.value); setPage(1); }} style={{ border: 'none', outline: 'none', background: 'transparent', minWidth: 140 }}>
            <option value="all">All Regimes</option>
            <option value="GST">GST</option>
            <option value="NON_GST">Local (NON_GST)</option>
          </select>
        </div>

        <div style={{ flex: 1 }} />

        {/* Equal-sized action buttons */}
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" onClick={openCreateGST} style={{ ...S.createGhost, minWidth: 160, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
            <PlusCircle size={14} style={{ marginRight: 8 }} />
            New GST PO
          </button>
          <button type="button" onClick={openCreateLocal} style={{ ...S.createPrimary, minWidth: 160, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
            <PlusCircle size={14} style={{ marginRight: 8, color: '#fff' }} />
            New Local Purchase
          </button>
        </div>
      </div>

      {/* table */}
      <div style={S.tableCard}>
        <div style={S.tableWrap}>
          <table style={S.table}>
            <thead style={S.thead}>
              <tr>
                <th style={{ ...S.th, width: 140, borderRight: '1px solid #E6E9EE' }}>Date</th>
                <th style={{ ...S.th, width: 240, borderRight: '1px solid #E6E9EE' }}>Purchase Order Number</th>
                <th style={{ ...S.th, minWidth: 220, borderRight: '1px solid #E6E9EE' }}>Party Name</th>
                <th style={{ ...S.th, width: 160, borderRight: '1px solid #E6E9EE' }}>Valid Till</th>
                 <th style={{ ...S.th, width: 120, textAlign: 'right' }}>Amount</th>
                <th style={{ ...S.th, width: 120 }}>Status</th>
                <th style={{ ...S.th, width: 64, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td style={S.td}><div style={{ height: 14, width: 80, background: '#F3F4F6', borderRadius: 4 }} /></td>
                    <td style={S.td}><div style={{ height: 14, width: 160, background: '#F3F4F6', borderRadius: 4 }} /></td>
                    <td style={S.td}><div style={{ height: 14, width: 240, background: '#F3F4F6', borderRadius: 4 }} /></td>
                    <td style={S.td}><div style={{ height: 14, width: 120, background: '#F3F4F6', borderRadius: 4 }} /></td>
                    <td style={{ ...S.td, textAlign: 'right' }}><div style={{ height: 14, width: 80, marginLeft: 'auto', background: '#F3F4F6', borderRadius: 4 }} /></td>
                    <td style={S.td}><div style={{ height: 14, width: 80, background: '#F3F4F6', borderRadius: 4 }} /></td>
                    <td style={{ ...S.td, textAlign: 'right' }}><div style={{ height: 28, width: 120, marginLeft: 'auto', background: '#F3F4F6', borderRadius: 6 }} /></td>
                  </tr>
                ))
              ) : (rows.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: 48 }}>
                    <div style={S.emptyWrapper}>
                      <div style={S.emptyIconBox}><ClipboardList size={28} color="#6B7280" /></div>
                      <div style={S.emptyTitle}>No Transactions Matching the current filter</div>
                      <div style={S.emptySub}>Try adjusting filters or create a new purchase order.</div>
                      <div style={S.emptyButtons}>
                        <button onClick={openCreateGST} style={{ ...S.createPrimary, background: '#0f766e', minWidth: 160 }}>+ New GST PO</button>
                        <button onClick={openCreateLocal} style={{ ...S.createGhost, minWidth: 160 }}>+ New Local Purchase</button>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map((po) => {
                  const isDraft = String(po.status).toLowerCase() === 'draft';
                  const canConfirm = isDraft;
                  const displayNumber =
                    po?.status === 'confirmed'
                      ? (String(po.tax_regime).toUpperCase() === 'NON_GST'
                          ? (po.local_purchase_po_number || 'LP-—')
                          : (po.po_number_code || 'PO-—'))
                      : '—';
                  return (
                    <tr key={po.id}>
                      <td style={S.td}>{formatDate(po.po_date || po.created_at)}</td>
                      <td style={S.td}>{displayNumber}</td>
                      <td style={S.td}>{po.supplier_name || '—'}</td>
                      <td style={S.td}>{formatDate(po.valid_till)}</td>
                      <td style={{ ...S.td, textAlign: 'right' }}>{formatINR(po.grand_total)}</td>
                      <td style={S.td}><StatusBadge value={po.status} /></td>
                      <td style={{ ...S.actionCell }}>
   <button
     type="button"
     style={S.dotBtn}
     onClick={(e) => { e.stopPropagation(); setMenuFor(menuFor === po.id ? null : po.id); }}
     aria-label="Actions"
   >
     <MoreVertical size={18} color="#6B7280" />
   </button>

   {menuFor === po.id && (
     <div style={S.menu} onClick={(e) => e.stopPropagation()}>
       <button style={S.menuItem} onClick={() => openEdit(po)}>
         <Pencil size={16} /> Edit
       </button>
       <button
         style={{ ...S.menuItem, opacity: canConfirm ? 1 : 0.5, cursor: canConfirm ? 'pointer' : 'not-allowed' }}
         onClick={() => canConfirm && handleConfirm(po)}
         disabled={!canConfirm}
       >
         <CheckCircle2 size={16} /> Confirm
       </button>
       <button style={S.menuItem} onClick={() => handleCancel(po)}>
         <XCircle size={16} /> Cancel
       </button>
       <button style={S.menuItem} onClick={() => handleExport(po)}>
         <FileDown size={16} /> Export
       </button>
       <button style={S.menuItem} onClick={() => handleDuplicate(po)}>
         <Copy size={16} /> Duplicate
       </button>
       <div style={{ height: 6 }} />
       <button
         style={{ ...S.menuItem, ...S.menuDanger }}
         onClick={() => handleDelete(po)}
         disabled={!isDraft}
       >
         <Trash2 size={16} /> Delete
       </button>
     </div>
   )}
 </td>
                    </tr>
                  );
                })
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* pager */}
      <div style={S.pager}>
        <button style={S.pagerBtn} onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>Prev</button>
        <div>Page {page} of {totalPages}</div>
        <button style={S.pagerBtn} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Next</button>
      </div>

      {/* custom date popup (under date control) */}
      {customOpen && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            left: customPos.left,
            top: customPos.top,
            zIndex: 1200,
            background: '#fff',
            border: '1px solid #E6E9EE',
            borderRadius: 8,
            boxShadow: '0 10px 30px rgba(2,6,23,0.08)',
            padding: 12,
            width: customPos.width,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
            <strong>Select Start Date</strong>
            <strong>End Date</strong>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <input type="date" value={customFrom || ''} onChange={(e) => setCustomFrom(e.target.value)} style={{ flex: 1, padding: 8, borderRadius: 8, border: '1px solid #E6E9EE' }} />
            <input type="date" value={customTo || ''} onChange={(e) => setCustomTo(e.target.value)} style={{ flex: 1, padding: 8, borderRadius: 8, border: '1px solid #E6E9EE' }} />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
            <button onClick={() => { setCustomOpen(false); setPreset('365d'); }} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' }}>Cancel</button>
            <button onClick={applyCustomRange} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#4F46E5', color: '#fff' }}>OK</button>
          </div>
        </div>
      )}
    </div>
  );
}