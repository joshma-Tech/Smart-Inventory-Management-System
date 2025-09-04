// src/components/purchaseorders/PoList.jsx
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { listPOs, createPO } from './poApi';

export default function PoList() {
  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(true);
  const [q] = useState(''); // search value (icon button for now)
  const [status, setStatus] = useState('all'); // all | open | confirmed | cancelled | draft
  const navigate = useNavigate();

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const data = await listPOs();
        setRows(Array.isArray(data) ? data : data?.items || []);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const onCreate = async () => {
    const draft = await createPO({});
    navigate(`${draft.id}`);
  };

  const filtered = useMemo(() => {
    const src = rows || [];
    const ql = q.trim().toLowerCase();
    return src.filter(r => {
      const statusOk = status === 'all' ? true : (r.status || '').toLowerCase() === status;
      const text = `${r.po_number ?? ''} ${r.supplier_name ?? ''}`.toLowerCase();
      const qOk = !ql || text.includes(ql);
      return statusOk && qOk;
    });
  }, [rows, q, status]);

  const hasAny = (rows || []).length > 0;

  const fmtDate = (iso) => {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }).replace(/ /g,' ');
  };
  const daysLeft = (iso) => {
    if (!iso) return '-';
    const d = new Date(iso), now = new Date();
    const diff = Math.ceil((d - now)/86400000);
    if (Number.isNaN(diff)) return '-';
    return diff > 0 ? `${diff} Days` : 'Expired';
  };
  const fmtINR = (n) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n || 0);

  return (
    <div className="po-root">
      <style>{`
        /* Stay inside the page/card; no viewport bleeding */
        .po-root{width:100%;margin:0}
        .po-container{padding:16px 24px}

        .po-head{margin-bottom:8px}
        .po-title{font-size:20px;font-weight:700;color:#111827}

        .po-toolbar{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin:12px 0}
        .po-controls{display:flex;align-items:center;gap:12px;flex-wrap:wrap}

        /* square search icon button */
        .po-icon-btn{
          width:38px;height:38px;
          border:1px solid #E1E4EA;border-radius:8px;background:#fff;
          display:inline-flex;align-items:center;justify-content:center;
          box-shadow:0 1px 0 rgba(16,24,40,.04);
          cursor:pointer;
        }
        .po-icon-btn:hover{background:#F9FAFB}

        /* selects */
        .po-select{height:38px;border:1px solid #e5e7eb;border-radius:8px;background:#fff;padding:0 10px;min-width:220px}

        /* primary CTA */
        .po-primary{
          background:#5B57FF;color:#fff;border:none;border-radius:10px;
          height:44px;padding:0 20px;font-weight:700;font-size:14px;cursor:pointer;
          box-shadow:0 1px 0 rgba(16,24,40,.04);
        }
        .po-primary:hover{filter:brightness(0.96)}

        /* table */
        .po-table{width:100%;background:#fff;border:1px solid #E3E8EF;border-radius:10px;overflow:hidden}
        .po-table table{width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed}
        /* Equal columns + fixed actions width */
        .po-table col.w-eq{width:calc((100% - 48px)/6)}
        .po-table col.w-act{width:48px}

        .po-table thead th,
        .po-table tbody td{box-sizing:border-box}

        .po-table thead th{
          background:#F3F4F6;color:#1f2937;font-weight:700;
          padding:12px;text-align:left;vertical-align:middle;
          border-bottom:1px solid #E3E8EF;border-right:1px solid #E5E7EB;
          white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
        }
        .po-table thead th:last-child{border-right:none}

        .po-table tbody td{
          padding:14px 12px;vertical-align:middle;color:#111827;font-weight:600;
          border-top:1px solid #EEF2F7;border-right:1px solid #F1F5F9;
          white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
        }
        .po-table tbody td:last-child{border-right:none}
        .po-table tbody tr:hover{background:#F9FAFB}
        .row-link{cursor:pointer}

        .status{display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700}
        .status.open{background:#FEF3C7;color:#92400E}
        .status.confirmed{background:#DCFCE7;color:#166534}
        .status.cancelled{background:#FEE2E2;color:#991B1B}
        .status.draft{background:#E5E7EB;color:#374151}
        .dots{font-size:18px;line-height:0.9;opacity:.6}

        .empty-row td{padding:60px 12px}
        .empty{display:flex;gap:12px;align-items:center;justify-content:center;color:#6B7280}
        .empty svg{width:28px;height:28px;opacity:.6}
      `}</style>

      <div className="po-container">
        <div className="po-head">
          <div className="po-title">Purchase Orders</div>
        </div>

        <div className="po-toolbar">
          <div className="po-controls">
            {/* square search icon button */}
            <button type="button" className="po-icon-btn" aria-label="Search">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none">
                <path d="M11 4a7 7 0 105.02 12.02L21 21" stroke="#525A6A" strokeWidth="1.8" strokeLinecap="round"/>
              </svg>
            </button>

            {/* date range */}
            <select className="po-select" defaultValue="365" aria-label="Date range">
              <option value="365">Last 365 Days</option>
              <option value="custom">Custom Date Range</option>
              <option value="30">Last 30 Days</option>
              <option value="14">Last 14 Days</option>
              <option value="7">Last 7 Days</option>
              <option value="week">This Week</option>
              <option value="today">Today</option>
            </select>

            {/* status */}
            <select className="po-select" value={status} onChange={(e)=>setStatus(e.target.value)} aria-label="Status">
              <option value="all">Show All</option>
              <option value="open">Show Open Orders</option>
              <option value="draft">Draft</option>
              <option value="confirmed">Confirmed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <button className="po-primary" onClick={onCreate}>Create Purchase Order</button>
        </div>

        <div className="po-table">
          <table role="table">
            <colgroup>
              <col className="w-eq" />  {/* Date */}
              <col className="w-eq" />  {/* PO Number */}
              <col className="w-eq" />  {/* Party Name */}
              <col className="w-eq" />  {/* Valid Till */}
              <col className="w-eq" />  {/* Amount */}
              <col className="w-eq" />  {/* Status */}
              <col className="w-act" /> {/* ... */}
            </colgroup>
            <thead>
              <tr>
                <th>Date</th>
                <th>Purchase Order Number</th>
                <th>Party Name</th>
                <th>Valid Till</th>
                <th>Amount</th>
                <th>Status</th>
                <th/>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr className="empty-row">
                  <td colSpan={7}>
                    <div className="empty">
                      <svg viewBox="0 0 24 24" fill="none"><path d="M5 4h9l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" stroke="#9CA3AF" strokeWidth="1.6"/><path d="M16 4v5h5" stroke="#9CA3AF" strokeWidth="1.6"/><path d="M9 14h6M9 11h6M9 17h4" stroke="#9CA3AF" strokeWidth="1.6"/></svg>
                      Loading…
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr className="empty-row">
                  <td colSpan={7}>
                    <div className="empty">
                      <svg viewBox="0 0 24 24" fill="none"><path d="M5 4h9l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" stroke="#9CA3AF" strokeWidth="1.6"/><path d="M16 4v5h5" stroke="#9CA3AF" strokeWidth="1.6"/><path d="M9 14h6M9 11h6M9 17h4" stroke="#9CA3AF" strokeWidth="1.6"/></svg>
                      {hasAny ? 'No transactions matching the current filter' : 'No orders yet.'}
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map(po => {
                  const st = (po.status || 'open').toLowerCase();
                  return (
                    <tr key={po.id} className="row-link" onClick={() => navigate(`${po.id}`)}>
                      <td>{fmtDate(po.created_at || po.created_on)}</td>
                      <td>{po.po_number ?? `Draft #${po.id}`}</td>
                      <td>{po.supplier_name || '-'}</td>
                      <td>{po.valid_till ? daysLeft(po.valid_till) : '-'}</td>
                      <td>{fmtINR(po.grand_total ?? 0)}</td>
                      <td><span className={`status ${st}`}>{(po.status || 'Open').replace(/^\w/, s => s.toUpperCase())}</span></td>
                      <td onClick={(e)=>e.stopPropagation()}><span className="dots">⋮</span></td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}