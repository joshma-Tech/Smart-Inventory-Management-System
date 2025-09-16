// src/components/purchaseorders/FiltersBar.jsx
import React, { useEffect, useRef, useState } from 'react';
import { Search, CalendarRange, Filter, PlusCircle } from 'lucide-react';

/*
  A single-file, self-contained FiltersBar that:
  - Shows a search box (magnifier) styled as a square control
  - Shows a Date dropdown (square control) with predefined ranges + Custom
  - Shows Status and Regime dropdowns styled the same way
  - Exposes onChange(filters) and onDatePreset(key)
  - Supports either a single Create button or split Create buttons via showSplitCreate

  This file uses inline styles only so it renders consistently without external CSS.
*/

const DATE_MENU = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'this_week', label: 'This Week' },
  { key: 'last_week', label: 'Last Week' },
  { key: '7d', label: 'Last 7 days' },
  { key: '1m', label: 'Last 1 month' },
  { key: '365d', label: 'Last 365 days' },
  { key: 'custom', label: 'Custom range' },
];

const STATUS_OPTIONS = [
  { value: 'open', label: 'Show Open Orders' },
  { value: 'draft', label: 'Draft' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'all', label: 'All' },
];

const REGIME_OPTIONS = [
  { value: 'all', label: 'All Regimes' },
  { value: 'GST', label: 'GST' },
  { value: 'NON_GST', label: 'Local (NON_GST)' },
];

function formatDateYMD(d) {
  if (!d) return '';
  const dt = new Date(d);
  return dt.toISOString().slice(0, 10);
}

function computeRangeForKey(key) {
  const today = new Date();
  const res = { key, from: formatDateYMD(today), to: formatDateYMD(today) };

  if (key === 'yesterday') {
    const d = new Date(); d.setDate(d.getDate() - 1);
    res.from = res.to = formatDateYMD(d);
  } else if (key === '7d') {
    const d = new Date(); const from = new Date(); from.setDate(d.getDate() - 6); res.from = formatDateYMD(from);
  } else if (key === '1m') {
    const to = new Date(); const from = new Date(); from.setMonth(to.getMonth() - 1); res.from = formatDateYMD(from);
  } else if (key === '365d') {
    const to = new Date(); const from = new Date(); from.setFullYear(to.getFullYear() - 1); res.from = formatDateYMD(from);
  } else if (key === 'this_week') {
    const to = new Date(); const from = new Date(); const day = to.getDay(); from.setDate(to.getDate() - (day === 0 ? 6 : day - 1)); res.from = formatDateYMD(from);
  } else if (key === 'last_week') {
    const to = new Date(); const day = to.getDay(); const lastSunday = new Date(to); lastSunday.setDate(to.getDate() - day - 1); const lastMonday = new Date(lastSunday); lastMonday.setDate(lastSunday.getDate() - 6); res.from = formatDateYMD(lastMonday); res.to = formatDateYMD(lastSunday);
  }

  return res;
}

export default function FiltersBar({
  filters = {},
  onChange = () => {},
  onDatePreset = () => {},
  onNewGST,
  onNewLocal,
  onCreate,
  showSplitCreate = false,
}) {
  const {
    search = '',
    preset = '365d',
    from = '',
    to = '',
    status = 'open',
    regime = 'all',
  } = filters || {};

  // local menu state for the date dropdown
  const [dateOpen, setDateOpen] = useState(false);
  const dateRef = useRef(null);

  useEffect(() => {
    function onDoc(e) {
      if (!dateRef.current) return;
      if (!dateRef.current.contains(e.target)) setDateOpen(false);
    }
    document.addEventListener('click', onDoc);
    return () => document.removeEventListener('click', onDoc);
  }, []);

  const emit = (patch) => {
    try { onChange({ ...(filters || {}), ...patch }); } catch (e) { console.warn('FiltersBar onChange error', e); }
  };

  const selectDateKey = (k) => {
    if (k === 'custom') {
      // show custom inputs inline (emit preset change) and let parent handle applying dates
      emit({ preset: 'custom' });
      onDatePreset?.('custom');
      setDateOpen(false);
      return;
    }
    const r = computeRangeForKey(k);
    emit({ preset: r.key, from: r.from, to: r.to });
    onDatePreset?.(r.key);
    setDateOpen(false);
  };

  // inline styles to replicate the square controls look
  const S = {
    wrapper: { display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 18px', background: 'transparent' },
    topRow: { display: 'flex', gap: 12, alignItems: 'center', width: '100%' },

    control: { display: 'inline-flex', alignItems: 'center', gap: 10, padding: '10px 12px', border: '1px solid #E6E9EE', borderRadius: 10, background: '#fff', minHeight: 44 },
    controlLabel: { fontSize: 14, color: '#374151' },
    iconSmall: { color: '#6B7280' },

    dateToggle: { minWidth: 220, justifyContent: 'space-between', cursor: 'pointer' },
    menu: { position: 'absolute', marginTop: 8, left: 0, minWidth: 220, background: '#fff', border: '1px solid #E6E9EE', borderRadius: 8, boxShadow: '0 8px 24px rgba(16,24,40,0.08)', zIndex: 2000, overflow: 'auto', maxHeight: 320 },
    menuItem: { padding: '10px 12px', cursor: 'pointer', borderBottom: '1px solid #F3F4F6' },
    menuItemHover: { background: '#F9FAFB' },

    selectsWrap: { display: 'flex', gap: 12, alignItems: 'center' },
    selectControl: { minWidth: 220, display: 'inline-flex', alignItems: 'center', justifyContent: 'space-between' },

    rightActions: { display: 'flex', gap: 10, marginLeft: 'auto' },
    btnPrimary: { background: '#4F46E5', color: '#fff', border: 'none', padding: '10px 16px', borderRadius: 10, cursor: 'pointer', fontWeight: 700 },
    btnGhost: { background: '#fff', color: '#374151', border: '1px solid #E6E9EE', padding: '10px 14px', borderRadius: 10, cursor: 'pointer', fontWeight: 700 },
  };

  return (
    <div style={S.wrapper} aria-label="purchase-filters">
      <div style={S.topRow}>
        {/* SEARCH control */}
        <div style={{ ...S.control, minWidth: 360 }} role="search" aria-label="Search purchase orders">
          <Search size={18} style={S.iconSmall} />
          <input
            type="search"
            placeholder="Search PO / LP number, supplier name or phone…"
            value={search}
            onChange={(e) => emit({ search: e.target.value })}
            style={{ border: 'none', outline: 'none', fontSize: 15, flex: 1, background: 'transparent' }}
          />
        </div>

        {/* DATE dropdown (custom menu) */}
        <div style={{ position: 'relative' }} ref={dateRef}>
          <div
            role="button"
            tabIndex={0}
            onClick={() => setDateOpen((v) => !v)}
            onKeyDown={(e) => { if (e.key === 'Enter') setDateOpen((v) => !v); }}
            style={{ ...S.control, ...S.dateToggle }}
            aria-haspopup="menu"
            aria-expanded={dateOpen}
            title="Select date range"
          >
            <div style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
              <CalendarRange size={16} style={S.iconSmall} />
              <span style={S.controlLabel}>{preset === 'custom' && from && to ? `${from} → ${to}` : (preset === '365d' ? 'Last 365 Days' : preset)}</span>
            </div>
            <div style={{ opacity: 0.8 }}>▾</div>
          </div>

          {dateOpen && (
            <div style={S.menu} role="menu" aria-label="Date presets">
              {DATE_MENU.map((m) => (
                <div
                  key={m.key}
                  role="menuitem"
                  onClick={() => selectDateKey(m.key)}
                  onKeyDown={(e) => { if (e.key === 'Enter') selectDateKey(m.key); }}
                  tabIndex={0}
                  style={S.menuItem}
                >
                  {m.label}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* STATUS + REGIME controls */}
        <div style={S.selectsWrap}>
          <div style={{ ...S.control, ...S.selectControl }}>
            <span style={S.controlLabel}>{STATUS_OPTIONS.find(o => o.value === status)?.label || 'Status'}</span>
            <select
              value={status}
              onChange={(e) => emit({ status: e.target.value })}
              aria-label="Status"
              style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: 14 }}
            >
              {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>

          <div style={{ ...S.control, ...S.selectControl }}>
            <span style={S.controlLabel}>{REGIME_OPTIONS.find(o => o.value === regime)?.label || 'Regime'}</span>
            <select
              value={regime}
              onChange={(e) => emit({ regime: e.target.value })}
              aria-label="Regime"
              style={{ border: 'none', outline: 'none', background: 'transparent', fontSize: 14 }}
            >
              {REGIME_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </div>

        {/* right actions */}
        <div style={S.rightActions}>
          {showSplitCreate ? (
            <>
              <button type="button" style={S.btnGhost} onClick={() => onNewGST?.()} aria-label="New GST PO">
                <PlusCircle size={14} style={{ marginRight: 8 }} /> New GST PO
              </button>
              <button type="button" style={{ ...S.btnPrimary, minWidth: 160 }} onClick={() => onNewLocal?.()} aria-label="New Local Purchase">
                <PlusCircle size={14} style={{ marginRight: 8, color: '#fff' }} /> New Local Purchase
              </button>
            </>
          ) : (
            <button type="button" style={S.btnPrimary} onClick={() => onCreate?.()} aria-label="Create Purchase Order">Create Purchase Order</button>
          )}
        </div>
      </div>

      {/* lower row reserved for filters label if needed (keeps vertical rhythm) */}
      <div style={{ display: 'flex', marginTop: 6, alignItems: 'center', gap: 10 }}>
        <Filter size={16} style={{ color: '#6B7280' }} />
        <strong style={{ color: '#374151' }}>Filters</strong>
      </div>
    </div>
  );
}