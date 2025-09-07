// src/components/purchaseorders/DatePresets.jsx
import React from 'react';

// Format to YYYY-MM-DD (local)
const ymd = (d) => {
  const dt = new Date(d);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

const DEFAULTS = [
  { key: '7d',  label: '7 days',    days: 7 },
  { key: '14d', label: '14 days',   days: 14 },
  { key: '1m',  label: '1 month',   days: 30 },
  { key: '3m',  label: '3 months',  days: 90 },
  { key: '6m',  label: '6 months',  days: 180 },
  { key: '365d',label: '365 days',  days: 365 },
];

export default function DatePresets({
  value,                 // { from, to } (YYYY-MM-DD)
  onChange,              // ({ from, to, key, label })
  onCustomRequest,       // () => open a custom date picker in parent
  presets = DEFAULTS,
  selectedKey,           // control selected (key) — optional
}) {
  const today = React.useMemo(() => ymd(new Date()), []);
  const activeKey = selectedKey || null;

  const makeRange = (days) => {
    const to = today;
    const from = ymd(addDays(new Date(today), -(days - 1)));
    return { from, to };
  };

  const clickPreset = (p) => {
    const range = makeRange(p.days);
    console.debug('[DatePresets] select →', p.key, range); // debug
    onChange?.({ ...range, key: p.key, label: p.label });
  };

  const clickCustom = () => {
    console.debug('[DatePresets] custom range requested'); // debug
    onCustomRequest?.();
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {presets.map((p) => {
        const active = activeKey === p.key;
        return (
          <button
            key={p.key}
            type="button"
            onClick={() => clickPreset(p)}
            className={[
              'px-3 py-1.5 rounded-full border text-xs font-medium transition',
              active
                ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
            ].join(' ')}
          >
            {p.label}
          </button>
        );
      })}
      <button
        type="button"
        onClick={clickCustom}
        className="px-3 py-1.5 rounded-full border border-gray-300 bg-white text-xs font-medium text-gray-700 hover:bg-gray-50"
      >
        Custom range
      </button>

      {value?.from && value?.to && (
        <span className="ml-1 text-xs text-gray-500">
          {value.from} → {value.to}
        </span>
      )}
    </div>
  );
}

/*
[Logs]
- Preset pick:  console.debug('[DatePresets] select →', key, {from,to})
- Custom click: console.debug('[DatePresets] custom range requested')

[Notes]
- Emits local-date YYYY-MM-DD ranges (inclusive) ending today.
- Parent owns any modal/calendar; this component only triggers onCustomRequest().
*/