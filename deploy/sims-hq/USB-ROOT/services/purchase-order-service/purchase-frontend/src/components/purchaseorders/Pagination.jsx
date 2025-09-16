// src/components/purchaseorders/Pagination.jsx
import React from 'react';

function clamp(n, min, max) { return Math.min(Math.max(n, min), max); }
function range(a, b) { return Array.from({ length: b - a + 1 }, (_, i) => a + i); }
function cx(...xs) { return xs.filter(Boolean).join(' '); }

export default function Pagination({
  page = 1,
  totalPages,       // preferred: pass this
  size = 20,        // fallback compute requires both size & total
  total = 0,
  onPageChange,
}) {
  const pages = Math.max(1, Number.isFinite(totalPages) ? totalPages : Math.ceil((total || 0) / Math.max(1, size)));
  const p = clamp(page, 1, pages);

  const go = (next) => {
    const to = clamp(next, 1, pages);
    if (to !== p) {
      console.debug('[Pagination] change →', to); // debug
      onPageChange?.(to);
    }
  };

  // windowed numbers (max 5 visible + edges)
  const window = 2;
  const start = Math.max(2, p - window);
  const end   = Math.min(pages - 1, p + window);
  const head  = [1];
  const tail  = pages > 1 ? [pages] : [];
  const middle = start <= end ? range(start, end) : [];

  return (
    <nav className="p-pager" aria-label="Pagination">
      <button
        type="button"
        onClick={() => go(p - 1)}
        className="p-btn"
        disabled={p <= 1}
      >
        Prev
      </button>

      {/* numbers */}
      {[...head, ...(start > 2 ? ['…'] : []), ...middle, ...(end < pages - 1 ? ['…'] : []), ...tail].map((n, i) => {
        const isEllipsis = n === '…';
        const isActive = n === p;
        return (
          <button
            key={`${n}-${i}`}
            type="button"
            onClick={() => !isEllipsis && go(n)}
            className={cx('p-btn', isEllipsis ? 'p-btn--ghost' : '', isActive ? 'is-active' : '')}
            disabled={isEllipsis}
          >
            {n}
          </button>
        );
      })}

      <button
        type="button"
        onClick={() => go(p + 1)}
        className="p-btn"
        disabled={p >= pages}
      >
        Next
      </button>
    </nav>
  );
}

/*
[Logs]
- On page change: console.debug('[Pagination] change →', to)

[Notes]
- Accepts either totalPages OR (total + size) to compute pages.
- Compact windowed pager with first/last and ellipses.
- Styled with purchase.css classes: .p-pager, .p-btn, .p-btn--ghost, .p-btn.is-active
*/