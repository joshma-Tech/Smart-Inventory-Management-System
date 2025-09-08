// src/components/purchaseorders/FiltersBar.jsx
import React from 'react';
import { Search, CalendarRange, Filter, PlusCircle } from 'lucide-react';

/*
Props:
 - filters: { search, preset, from, to, status, regime }
 - onChange(filters): called when any filter value changes
 - onDatePreset(key): optional, called when preset selected (key string)
 - onNewGST(): callback when New GST PO is requested
 - onNewLocal(): callback when New Local Purchase is requested
 - onCreate(): callback when single Create Purchase Order is requested
 - showSplitCreate: boolean - if true, show two buttons (New GST PO / New Local Purchase). Default false (single create).
*/

const DATE_PRESETS = [
  { key: '7d', label: 'Last 7 days', days: 7 },
  { key: '14d', label: 'Last 14 days', days: 14 },
  { key: '1m', label: 'Last 1 month', days: 30 },
  { key: '3m', label: 'Last 3 months', days: 90 },
  { key: '6m', label: 'Last 6 months', days: 180 },
  { key: '365d', label: 'Last 365 days', days: 365 },
  { key: 'custom', label: 'Custom' },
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

function formatDateYYYYMMDD(d) {
  if (!d) return '';
  const dt = new Date(d);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function makeRange(days) {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - (days - 1));
  return { from: formatDateYYYYMMDD(from), to: formatDateYYYYMMDD(to) };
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

  // Small wrapper to merge and emit filter changes
  const emit = (patch) => {
    try { onChange({ ...(filters || {}), ...patch }); } catch (e) { console.warn('FiltersBar onChange error', e); }
  };

  const onPresetClick = (p) => {
    if (p.key === 'custom') {
      emit({ preset: 'custom' });
      onDatePreset?.('custom');
      return;
    }
    const r = makeRange(p.days || 365);
    emit({ preset: p.key, from: r.from, to: r.to });
    onDatePreset?.(p.key);
  };

  // Inline styles (self-contained)
  const S = {
    wrapper: { display: 'flex', flexDirection: 'column', gap: 12, padding: '12px 18px', background: '#fff' },
    topRow: { display: 'flex', gap: 12, alignItems: 'center', width: '100%' },
    searchBox: { display: 'flex', alignItems: 'center', gap: 8, border: '1px solid #E6E9EE', borderRadius: 10, padding: '6px 10px', background: '#fff', minWidth: 240 },
    searchInput: { border: 'none', outline: 'none', fontSize: 14, padding: '6px 8px', width: '320px', background: 'transparent' },
    presetWrap: { display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', flex: 1 },
    presetList: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
    presetBtn: (active) => ({
      padding: '8px 10px',
      borderRadius: 8,
      border: active ? '1px solid #C7B3FF' : '1px solid #E6E9EE',
      background: active ? '#F5F3FF' : '#fff',
      fontSize: 13,
      cursor: 'pointer',
      minWidth: 96,
      textAlign: 'center',
    }),
    rightActions: { display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'flex-end', minWidth: 220 },
    createPrimary: { background: '#4F46E5', color: '#fff', border: 'none', padding: '10px 18px', borderRadius: 10, cursor: 'pointer', fontWeight: 600 },
    createGhost: { background: '#fff', color: '#374151', border: '1px solid #E6E9EE', padding: '9px 14px', borderRadius: 10, cursor: 'pointer', fontWeight: 600 },

    // lower row
    lowerRow: { display: 'flex', gap: 10, alignItems: 'center', marginTop: 6 },
    labelFilter: { display: 'flex', alignItems: 'center', gap: 8, color: '#374151', fontWeight: 600 },
    select: { padding: '8px 12px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff', fontSize: 14 },
    dateInputs: { display: 'flex', gap: 6, alignItems: 'center' },
    dateInput: { padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', fontSize: 14 },
  };

  return (
    <div style={S.wrapper} role="region" aria-label="Purchase filters">
      <div style={S.topRow}>
        {/* SEARCH */}
        <div style={S.searchBox}>
          <Search size={16} color="#9CA3AF" />
          <input
            type="search"
            placeholder="Search PO / LP number, supplier name or phone…"
            value={search}
            onChange={(e) => emit({ search: e.target.value })}
            style={S.searchInput}
            aria-label="Search purchase orders"
          />
        </div>

        {/* DATE PRESETS CENTER */}
        <div style={S.presetWrap}>
          <CalendarRange size={18} color="#6B7280" />
          <div style={S.presetList} role="toolbar" aria-label="Date presets">
            {DATE_PRESETS.map((p) => {
              const active = p.key === preset;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => onPresetClick(p)}
                  aria-pressed={active}
                  style={S.presetBtn(active)}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT ACTIONS - create */}
        <div style={S.rightActions}>
          {showSplitCreate ? (
            <>
              <button type="button" onClick={() => (onNewGST ? onNewGST() : null)} style={S.createGhost} aria-label="New GST PO">
                <PlusCircle size={14} style={{ marginRight: 6 }} /> New GST PO
              </button>
              <button type="button" onClick={() => (onNewLocal ? onNewLocal() : null)} style={{ ...S.createPrimary, minWidth: 160 }} aria-label="New Local Purchase">
                <PlusCircle size={14} style={{ marginRight: 6, color: '#fff' }} /> New Local Purchase
              </button>
            </>
          ) : (
            <button type="button" onClick={() => (onCreate ? onCreate() : null)} style={S.createPrimary} aria-label="Create Purchase Order">
              Create Purchase Order
            </button>
          )}
        </div>
      </div>

      {/* LOWER FILTER ROW */}
      <div style={S.lowerRow}>
        <div style={S.labelFilter}><Filter size={16} /> Filters</div>

        <select
          value={status}
          onChange={(e) => emit({ status: e.target.value })}
          aria-label="Status"
          style={S.select}
        >
          {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>

        <select
          value={regime}
          onChange={(e) => emit({ regime: e.target.value })}
          aria-label="Regime"
          style={S.select}
        >
          {REGIME_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>

        {preset === 'custom' && (
          <div style={S.dateInputs}>
            <input
              type="date"
              value={from || ''}
              onChange={(e) => emit({ from: e.target.value })}
              style={S.dateInput}
              aria-label="From date"
            />
            <span style={{ color: '#6B7280' }}>to</span>
            <input
              type="date"
              value={to || ''}
              onChange={(e) => emit({ to: e.target.value })}
              style={S.dateInput}
              aria-label="To date"
            />
            <button
              type="button"
              onClick={() => { emit({ preset: 'custom' }); onDatePreset?.('custom'); }}
              style={{ ...S.createGhost, padding: '8px 12px' }}
            >
              Apply
            </button>
          </div>
        )}

        <div style={{ flex: 1 }} />
      </div>
    </div>
  );
}