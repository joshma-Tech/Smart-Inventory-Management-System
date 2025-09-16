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
  { key: '7d',  label: '7d',  days: 7 },
  { key: '14d', label: '14d', days: 14 },
  { key: '1m',  label: '1m',  days: 30 },
  { key: '3m',  label: '3m',  days: 90 },
  { key: '6m',  label: '6m',  days: 180 },
  { key: '365d',label: '365d',days: 365 },
];

export default function DatePresets({
  value,                 // { from, to } (YYYY-MM-DD)
  onChange,              // ({ from, to, key, label })
  onCustomRequest,       // () => open a custom date picker in parent
  presets = DEFAULTS,
  selectedKey,           // control selected (key) — optional
}) {
  const today = React.useMemo(() => ymd(new Date()), []);
  const activeKey = selectedKey || value?.key || null;

  const makeRange = (days) => {
    const to = today;
    const from = ymd(addDays(new Date(today), -(days - 1)));
    return { from, to };
  };

  const clickPreset = (p) => {
    const range = makeRange(p.days);
    // friendly payload
    onChange?.({ ...range, key: p.key, label: p.label });
  };

  const clickCustom = () => {
    // notify parent to open a custom picker/modal
    onCustomRequest?.();
  };

  // Inline styles so this file does not depend on purchase.css
  const styles = {
    wrapper: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
    chip: {
      padding: '6px 10px',
      borderRadius: 9999,
      border: '1px solid #E5E7EB',
      background: '#fff',
      fontSize: 13,
      cursor: 'pointer',
      lineHeight: '1',
      minWidth: 44,
      textAlign: 'center',
    },
    chipActive: {
      background: '#0ea5a4', // teal-500
      color: '#fff',
      borderColor: 'transparent',
    },
    custom: {
      padding: '6px 10px',
      borderRadius: 9999,
      border: '1px dashed #D1D5DB',
      background: '#fff',
      fontSize: 13,
      cursor: 'pointer',
    },
    rangeLabel: { marginLeft: 6, color: '#6B7280', fontSize: 13 },
  };

  return (
    <div style={styles.wrapper} role="toolbar" aria-label="Date presets">
      {presets.map((p) => {
        const active = activeKey === p.key;
        return (
          <button
            key={p.key}
            type="button"
            aria-pressed={active}
            onClick={() => clickPreset(p)}
            style={{ ...styles.chip, ...(active ? styles.chipActive : {}) }}
            title={p.label}
          >
            {p.label}
          </button>
        );
      })}

      <button
        type="button"
        onClick={clickCustom}
        style={styles.custom}
        title="Custom range"
      >
        Custom
      </button>

      {(value?.from && value?.to) && (
        <span style={styles.rangeLabel} aria-hidden>
          {value.from} → {value.to}
        </span>
      )}
    </div>
  );
}