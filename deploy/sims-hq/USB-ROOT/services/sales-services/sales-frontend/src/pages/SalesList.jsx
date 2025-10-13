// src/pages/SalesList.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, CalendarRange, Filter, PlusCircle, ClipboardList,
  MoreVertical, Pencil, FileDown, Copy, Trash2
} from 'lucide-react';
import { SALES_BASE, listSalesBills, exportSalesBill, deleteSalesBill } from '../api.js';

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
function isPaidRow(row) {
  return String(row?.status || '').toLowerCase() === 'paid';
}
// helpers available to the whole module
function pick(obj, keys = []) {
  for (const k of keys) {
    const v = k.split('.').reduce((o, p) => (o ? o[p] : undefined), obj);
    if (v != null && String(v).trim() !== '') return v;
  }
  return null;
}

function displayCustomer(row) {
  return (
    pick(row, [
      'customer_name', 'party_name',
      'customer.display_name', 'customer.company_name', 'customer.name',
    ]) || '—'
  );
}

function displayBranch(row) {
  return (
    pick(row, [
      'customer_branch_name', 'branch_name',
      'customer_branch.display_name', 'customer_branch.name', 'branch.name',
    ]) || null
  );
}

function displayShipTo(row) {
  const street = pick(row, ['ship_to_street', 'ship_to.line1', 'ship_to.address_line1', 'ship_to.street']);
  const city   = pick(row, ['ship_to_city', 'ship_to.city']);
  const state  = pick(row, ['ship_to_state', 'ship_to.state', 'ship_to.state_name']);
  const parts  = [street, city, state].filter(Boolean);

  if (parts.length === 0) {
    const bStreet = pick(row, ['bill_to_street']);
    const bCity   = pick(row, ['bill_to_city']);
    const bState  = pick(row, ['bill_to_state']);
    const bParts  = [bStreet, bCity, bState].filter(Boolean);
    if (bParts.length) return bParts.join(', ');
  }
  return parts.length ? parts.join(', ') : '—';
}

function StatusBadge({ value }) {
  const s = String(value || '').toLowerCase();
  const map = {
    draft:     { bg: '#FFF7E6', text: '#D97706' },
    quotation: { bg: '#FFF7E6', text: '#D97706' },
    issued:    { bg: '#ECFDF5', text: '#047857' },
    confirmed: { bg: '#ECFDF5', text: '#047857' },
    paid:      { bg: '#E6FFFA', text: '#0F766E' },
    cancelled: { bg: '#FEF2F2', text: '#B91C1C' },
  };
  const { bg, text } = map[s] || { bg: '#EEF2FF', text: '#4F46E5' };
  return (
    <span style={{ display:'inline-block', padding:'6px 10px', borderRadius:10, fontWeight:700, lineHeight:1, background:bg, color:text }}>
      {s.charAt(0).toUpperCase() + s.slice(1)}
    </span>
  );
}

export default function SalesList() {
  const navigate = useNavigate();
  const ABS_BASE = '/sales';

  // filters
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef(null);

  const [preset, setPreset] = useState('365d');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [status, setStatus] = useState('open');

  // table
  const [rows, setRows] = useState([]);
  const [menuFor, setMenuFor] = useState(null);
  const [loading, setLoading] = useState(false);
const [page, setPage] = useState(1);
const [size] = useState(20);
const [total, setTotal] = useState(0);                 // ← add this
const [stats, setStats] = useState({ quotation: 0, paid: 0 });

// live counters
const fetchCounters = useCallback(async () => {
  try {
    const base = {
      from: from || undefined,
      to: to || undefined,
      q: search || undefined,
      metrics: 'true',
      page: 1, size: 1,
    };
    const [qRes, pRes] = await Promise.all([
      listSalesBills({ ...base, status: 'quotation' }),
      listSalesBills({ ...base, status: 'paid' }),
    ]);
    setStats({
      quotation: Number(qRes?.metrics?.total_count || 0),
      paid: Number(pRes?.metrics?.total_count || 0),
    });
  } catch (e) {
    console.error('stats fetch failed', e);
    setStats({ quotation: 0, paid: 0 });
  }
}, [from, to, search]);

  useEffect(() => { fetchCounters(); }, [fetchCounters]);
  // custom date popup
  const [customOpen, setCustomOpen] = useState(false);
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const dateControlRef = useRef(null);
  const [customPos, setCustomPos] = useState({ left: 0, top: 0, width: 360 });
const openView = (row) => navigate(`${ABS_BASE}/${row.id}`);
  const totalPages = Math.max(1, Math.ceil((total || 0) / size));

  const apiParams = useMemo(() => {
    const p = { page, size, from: from || undefined, to: to || undefined, q: search || undefined };
    if (status && status !== 'open' && status !== 'all') p.status = status;
    return p;
  }, [page, size, from, to, search, status]);

  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
const res = await listSalesBills({ ...apiParams, include: 'customer,branch,shipping' });
      const data = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      const serverTotal = Number(res?.total ?? (Array.isArray(res) ? res.length : 0));
      // live counters from the full (unfiltered) page response

      const filtered = status === 'open'
        ? data.filter(r => {
            const s = String(r?.status || '').toLowerCase();
             return s === 'quotation' || s === 'unpaid' || s === 'draft' || s === 'issued' || s === 'confirmed';
          })
        : data;
      setRows(filtered);
      setTotal(serverTotal);
    } catch (e) {
      console.error('sales list fetch failed', e);
      setRows([]); setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [apiParams, status]);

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





  useEffect(() => {
    if (preset !== 'custom') {
      const p = DATE_PRESETS.find(d => d.key === preset);
      if (p?.days) { const r = makeRangeFromDays(p.days); setFrom(r.from); setTo(r.to); }
      setCustomOpen(false);
    } else {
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

  const openCreate = () => navigate(`${ABS_BASE}/new`);
  const openEdit = (row) => navigate(`${ABS_BASE}/${row.id}`);
  const handleDuplicate = (row) => navigate(`${ABS_BASE}/${row.id}?duplicate=1`);
  const handleExport = (row) => {
    if (typeof exportSalesBill === 'function') exportSalesBill(row.id);
    else window.open(`${SALES_BASE}/${row.id}/export`, '_blank');
  };
  async function handleDelete(row) {
    if (!confirm(`Delete draft ${row?.invoice_number || row?.bill_number || row?.id}? This cannot be undone.`)) return;
    try { await deleteSalesBill(row.id); await fetchList(); alert('Deleted'); }
    catch (e) { alert('Delete failed: ' + (e?.message || e)); }
  }

  const applyCustomRange = () => {
    if (!customFrom || !customTo) { alert('Select both dates'); return; }
    setFrom(customFrom); setTo(customTo); setPreset('custom'); setCustomOpen(false); setPage(1);
  };

  const S = {
    page: { padding: 20, fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial', color: '#111827' },
    headerRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
    title: { fontSize: 28, fontWeight: 800 },
    topBar: { display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 },
    iconBox: { width: 44, height: 44, borderRadius: 8, border: '1px solid #E6E9EE', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff', cursor: 'pointer' },
    selectBox: { display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff', minWidth: 220 },
    presetCenter: { display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' },
    createPrimary: { background: '#4F46E5', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: 8, cursor: 'pointer', fontWeight: 700, height: 44 },

    tableCard: { border: '1px solid #E6E9EE', borderRadius: 8, overflow: 'hidden', background: '#fff' },
    tableWrap: { overflowX: 'auto' },
    table: { width: '100%', borderCollapse: 'separate', borderSpacing: 0, minWidth: 900 },
    thead: { background: '#F3F4F6' },
    th: { padding: '12px 16px', textAlign: 'left', borderBottom: '1px solid #D7DEE8', borderRight: '1px solid #D7DEE8', fontWeight: 700, color: '#111827' },
    td: { padding: '12px 16px', borderBottom: '1px solid #D7DEE8', borderRight: '1px solid #D7DEE8' },

    actionCell: { position: 'relative', padding: '0 10px', textAlign: 'right' },
    dotBtn: { width: 28, height: 28, borderRadius: 8, border: '1px solid #E1E6EF', background: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' },

    menu: { position: 'absolute', right: 16, top: 42, zIndex: 10, width: 200, background: '#fff', border: '1px solid #E6E9EE', borderRadius: 10, boxShadow: '0 10px 30px rgba(2,6,23,0.12)', padding: 6 },
    menuItem: { display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '10px 10px', borderRadius: 8, border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left' },
    menuDanger: { color: '#b91c1c' },

    emptyWrapper: { padding: '3.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 },
    emptyIconBox: { width: 64, height: 64, borderRadius: 10, background: '#FBFBFD', border: '1px solid #EEF2F7', display: 'flex', alignItems: 'center', justifyContent: 'center' },
    emptyTitle: { fontSize: 16, fontWeight: 700, color: '#111827' },
    emptySub: { color: '#6B7280' },

    pager: { display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', padding: 12 },
    // ✅ fixed bad quoting here
    pagerBtn: { padding: '8px 10px', borderRadius: 6, border: '1px solid #E6E9EE', background: '#fff', cursor: 'pointer' },
    statBar: { display: 'flex', gap: 10, margin: '8px 0 12px 0' },
statCard: { border: '1px solid #E6E9EE', background: '#fff', borderRadius: 8, padding: '8px 12px', display: 'flex', alignItems: 'baseline', gap: 8 },
statNum: { fontWeight: 800, fontSize: 16 },
statLabel: { color: '#6B7280', fontSize: 12 },
  };

  return (
    <div style={S.page}>
      <div style={S.headerRow}>
        <div style={S.title}>Sales</div>
      </div>

      {/* top bar */}
      <div style={S.topBar}>
        <div style={S.iconBox} onClick={() => setSearchOpen(s => !s)} title="Search">
          <Search size={18} color="#6B7280" />
        </div>
        {searchOpen && (
          <div style={{ minWidth: 420 }}>
            <input
              ref={searchInputRef}
              placeholder="Search invoice number, bill no, customer name or phone…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              style={{ width: '420px', padding: '10px 12px', borderRadius: 8, border: '1px solid #E6E9EE' }}
            />
          </div>
        )}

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

        <div style={S.selectBox}>
          <Filter size={14} color="#6B7280" />
          <select
            value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            style={{ border: 'none', outline: 'none', background: 'transparent', minWidth: 160 }}
          >
            <option value="open">Show Open</option>
            <option value="draft">Draft</option>
             <option value="quotation">Quotation</option>
 <option value="unpaid">Unpaid</option>
            <option value="issued">Issued</option>
            <option value="confirmed">Confirmed</option>
            <option value="paid">Paid</option>
            <option value="cancelled">Cancelled</option>
            <option value="all">All</option>
          </select>
        </div>

        <div style={{ flex: 1 }} />

        <button type="button" onClick={openCreate} style={{ ...S.createPrimary, minWidth: 160, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
          <PlusCircle size={14} style={{ marginRight: 8, color: '#fff' }} />
          New Sale
        </button>
      </div>

{/* live counters */}
<div style={S.statBar}>
  <div style={S.statCard}>
    <span style={S.statNum}>{stats.quotation}</span>
    <span style={S.statLabel}>Quotations</span>
  </div>
  <div style={S.statCard}>
    <span style={S.statNum}>{stats.paid}</span>
    <span style={S.statLabel}>Paid Bills</span>
  </div>
</div>
      {/* table */}
      <div style={S.tableCard}>
        <div style={S.tableWrap}>
          <table style={S.table}>
            <thead style={S.thead}>
              <tr>
                <th style={{ ...S.th, width: 140 }}>Date</th>
                <th style={{ ...S.th, width: 220 }}>Invoice Number</th>
                <th style={{ ...S.th, minWidth: 220 }}>Customer</th>
                <th style={{ ...S.th, width: 120, textAlign: 'right' }}>Amount</th>
                <th style={{ ...S.th, width: 120 }}>Status</th>
                <th style={{ ...S.th, width: 64, borderRight: 'none', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td style={S.td}><div style={{ height: 14, width: 80, background: '#F3F4F6', borderRadius: 4 }} /></td>
                    <td style={S.td}><div style={{ height: 14, width: 160, background: '#F3F4F6', borderRadius: 4 }} /></td>
                    <td style={S.td}><div style={{ height: 14, width: 240, background: '#F3F4F6', borderRadius: 4 }} /></td>
                    <td style={{ ...S.td, textAlign: 'right' }}><div style={{ height: 14, width: 80, marginLeft: 'auto', background: '#F3F4F6', borderRadius: 4 }} /></td>
                    <td style={S.td}><div style={{ height: 14, width: 80, background: '#F3F4F6', borderRadius: 4 }} /></td>
                    <td style={{ ...S.td, textAlign: 'right' }}><div style={{ height: 28, width: 120, marginLeft: 'auto', background: '#F3F4F6', borderRadius: 6 }} /></td>
                  </tr>
                ))
              ) : (rows.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: 48 }}>
                    <div style={S.emptyWrapper}>
                      <div style={S.emptyIconBox}><ClipboardList size={28} color="#6B7280" /></div>
                      <div style={S.emptyTitle}>No Sales Matching the current filter</div>
                      <div style={S.emptySub}>Try adjusting filters or create a new sale.</div>
                      <div>
                        <button onClick={openCreate} style={{ ...S.createPrimary, minWidth: 160 }}>
                          + New Sale
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const displayNumber =
                    row?.invoice_number ||
                    row?.bill_number ||
                    row?.sales_bill_number ||
                    row?.number || '—';
                  return (
                    <tr key={row.id}>
                      <td style={S.td}>{formatDate(row.bill_date || row.invoice_date || row.created_at)}</td>
                      <td style={S.td}>{displayNumber}</td>
               <td style={S.td}>
  <div style={{ fontWeight: 700 }}>{displayCustomer(row)}</div>
  <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>
    {displayBranch(row) ? <>Branch: {displayBranch(row)} • </> : null}
    Ship To: {displayShipTo(row)}
  </div>
</td>
                      <td style={{ ...S.td, textAlign: 'right' }}>{formatINR(row.grand_total || row.net_total)}</td>
                      <td style={S.td}><StatusBadge value={row.status} /></td>
                      <td style={{ ...S.actionCell }}>
                        <button
                          type="button"
                          style={S.dotBtn}
                          onClick={(e) => { e.stopPropagation(); setMenuFor(menuFor === row.id ? null : row.id); }}
                          aria-label="Actions"
                        >
                          <MoreVertical size={18} color="#6B7280" />
                        </button>

                        {menuFor === row.id && (
                          <div style={S.menu} onClick={(e) => e.stopPropagation()}>
                           {isPaidRow(row) ? (
  <button style={S.menuItem} onClick={() => openView(row)}>
    <ClipboardList size={16} /> View
  </button>
) : (
  <button style={S.menuItem} onClick={() => openEdit(row)}>
    <Pencil size={16} /> Edit
  </button>
)}
                            <button style={S.menuItem} onClick={() => handleExport(row)}>
                              <FileDown size={16} /> Export
                            </button>
                            <button style={S.menuItem} onClick={() => handleDuplicate(row)}>
                              <Copy size={16} /> Duplicate
                            </button>
                            <div style={{ height: 6 }} />
                            <button style={{ ...S.menuItem, ...S.menuDanger }} onClick={() => handleDelete(row)}>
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

      {/* custom date popup */}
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