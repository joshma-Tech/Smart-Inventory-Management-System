// src/components/purchaseorders/FiltersBar.jsx
import React from 'react';
import {
  Search,
  CalendarRange,
  Filter,
  PlusCircle,
} from 'lucide-react';

const DATE_PRESETS = [
  { value: '7d', label: 'Last 7 days' },
  { value: '14d', label: 'Last 14 days' },
  { value: '1m', label: 'Last 1 month' },
  { value: '3m', label: 'Last 3 months' },
  { value: '6m', label: 'Last 6 months' },
  { value: '365d', label: 'Last 365 days' },
  { value: 'custom', label: 'Custom range' },
];

const STATUS_OPTIONS = [
  { value: 'open', label: 'Open (Draft + Confirmed)' },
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

export default function FiltersBar({
  q,
  onQChange,

  datePreset,
  onDatePresetChange,

  from,
  to,
  onDateRangeChange, // (fromStr, toStr)

  status,
  onStatusChange,

  regime,
  onRegimeChange,

  onCreateGST,
  onCreateLocal,
}) {
  const isCustom = datePreset === 'custom';

  return (
    <div className="w-full bg-white/90 backdrop-blur border border-gray-200 rounded-xl shadow-sm p-3 md:p-4">
      {/* Row 1: Search + Quick Presets */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        {/* Search */}
        <label className="relative flex-1">
          <span className="absolute left-3 top-1/2 -translate-y-1/2">
            <Search size={16} className="text-gray-400" />
          </span>
          <input
            value={q}
            onChange={(e) => onQChange?.(e.target.value)}
            placeholder="Search PO / LP number, supplier name or phone…"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            type="text"
          />
        </label>

        {/* Date preset */}
        <div className="flex items-center gap-2">
          <CalendarRange size={18} className="text-gray-500" />
          <select
            value={datePreset}
            onChange={(e) => onDatePresetChange?.(e.target.value)}
            className="min-w-44 rounded-lg border border-gray-300 py-2 px-3 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            title="Date range"
          >
            {DATE_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </div>

        {/* Custom range inputs */}
        {isCustom && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={from || ''}
              onChange={(e) => onDateRangeChange?.(e.target.value || null, to || null)}
              className="rounded-lg border border-gray-300 py-2 px-3 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <span className="text-gray-500">to</span>
            <input
              type="date"
              value={to || ''}
              onChange={(e) => onDateRangeChange?.(from || null, e.target.value || null)}
              className="rounded-lg border border-gray-300 py-2 px-3 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        )}
      </div>

      {/* Row 2: Filters + Actions */}
      <div className="mt-3 flex flex-col md:flex-row md:items-center gap-3">
        <div className="flex items-center gap-2 text-gray-600">
          <Filter size={16} />
          <span className="text-sm font-medium">Filters</span>
        </div>

        {/* Status */}
        <select
          value={status}
          onChange={(e) => onStatusChange?.(e.target.value)}
          className="rounded-lg border border-gray-300 py-2 px-3 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          title="Status"
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>

        {/* Regime */}
        <select
          value={regime}
          onChange={(e) => onRegimeChange?.(e.target.value)}
          className="rounded-lg border border-gray-300 py-2 px-3 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          title="Tax Regime"
        >
          {REGIME_OPTIONS.map((r) => (
            <option key={r.value} value={r.value}>{r.label}</option>
          ))}
        </select>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Primary actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onCreateGST?.()}
            className="inline-flex items-center gap-2 rounded-lg border border-indigo-600 text-indigo-700 hover:bg-indigo-50 px-3 py-2 font-medium"
            title="Create GST Purchase Order"
          >
            <PlusCircle size={18} />
            <span>New GST PO</span>
          </button>
          <button
            type="button"
            onClick={() => onCreateLocal?.()}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 px-3 py-2 font-medium"
            title="Create Local (NON_GST) Purchase"
          >
            <PlusCircle size={18} />
            <span>New Local Purchase</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/*
Notes / wiring (keep for reference)
-----------------------------------
• Props come from the state hook (usePOQueryState):
   - q, setQ (debounced in hook)
   - datePreset, setDatePreset
   - from, to, setDateRange(from, to)
   - status, setStatus
   - regime, setRegime
   - onCreateGST(), onCreateLocal()

• Date presets (7d, 14d, 1m, 3m, 6m, 365d, custom) match the product spec.
  When preset !== 'custom', 'from'/'to' are derived in the hook.
  When preset === 'custom', the two <input type="date"> are enabled and call onDateRangeChange.

• Backend query mapping (handled by the hook when calling listPOs):
   q → ?q
   status → ?status (open|draft|confirmed|cancelled|all)
   regime → ?tax_regime=GST|NON_GST (skip for 'all')
   from/to → ?from=YYYY-MM-DD&to=YYYY-MM-DD

• UI rules:
   - Two primary action buttons on the right:
       New GST PO → POST /purchase/po { tax_regime: 'GST' }
       New Local  → POST /purchase/po { tax_regime: 'NON_GST' }
   - Tailwind-only styling, no external UI libs.
   - Accessible labels via title/placeholder. No router logic here.

• Change log:
   - v1: initial version with search, date presets incl. custom range, status/regime filters, and action buttons.
*/