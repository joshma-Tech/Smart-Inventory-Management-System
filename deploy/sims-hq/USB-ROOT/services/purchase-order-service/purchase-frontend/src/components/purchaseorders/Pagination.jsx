// src/components/purchaseorders/Pagination.jsx
import React from 'react';

function clamp(n, min, max) { return Math.min(Math.max(n, min), max); }
function range(a, b) { return Array.from({ length: b - a + 1 }, (_, i) => a + i); }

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
    <nav className="flex items-center justify-end gap-1 text-sm" aria-label="Pagination">
      <button
        type="button"
        onClick={() => go(p - 1)}
        className="px-2 py-1 rounded-md border border-gray-200 hover:bg-gray-50 disabled:opacity-50"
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
            className={[
              'px-3 py-1 rounded-md border',
              isEllipsis
                ? 'cursor-default border-transparent text-gray-400'
                : isActive
                ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                : 'border-gray-200 hover:bg-gray-50'
            ].join(' ')}
            disabled={isEllipsis}
          >
            {n}
          </button>
        );
      })}

      <button
        type="button"
        onClick={() => go(p + 1)}
        className="px-2 py-1 rounded-md border border-gray-200 hover:bg-gray-50 disabled:opacity-50"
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
*/