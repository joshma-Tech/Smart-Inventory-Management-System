// services/purchase-order-service/purchase-frontend/src/pages/GrnView.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getPO, exportPO, poMediaURL } from '../api.js';

const INR = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
    .format(Number(n || 0));

const round2 = (x) => Math.round((Number(x) + Number.EPSILON) * 100) / 100;

const fmtDate = (d) => {
  if (!d) return '—';
  const s = String(d);
  const dt = s.length === 10 ? new Date(`${s}T00:00:00`) : new Date(s);
  if (isNaN(dt)) return '—';
  return dt.toLocaleDateString();
};

const fmtAddress = (obj, prefix = 'ship_from') =>
  [obj?.[`${prefix}_street`], obj?.[`${prefix}_city`], obj?.[`${prefix}_state`],
   obj?.[`${prefix}_country`], obj?.[`${prefix}_postal_code`]]
   .filter(Boolean).join(', ') || '—';

const pickArr = (r) =>
  Array.isArray(r) ? r :
  r?.data ?? r?.rows ?? r?.items ?? r?.results ?? r?.attachments ?? [];

export default function GrnView() {
  const { poId } = useParams();
  const navigate = useNavigate();

  const [po, setPo] = useState(null);
  const [lines, setLines] = useState([]);
  const [charges, setCharges] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const isGST = (po?.tax_regime || 'GST') === 'GST';

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true); setErr('');
      try {
        // header (fast)
        const header = await getPO(poId);
        const H = header?.data ?? header;

        // full view (lines + charges + attachments)
        const full = await exportPO(poId); // your API returns the whole document
        const F = full?.data ?? full;

        if (!alive) return;
        // prefer data from the "full" call when available
        setPo(F || H || null);
        setLines(Array.isArray(F?.lines) ? F.lines : []);
        setCharges(Array.isArray(F?.charges) ? F.charges : []);
        setAttachments(Array.isArray(F?.attachments) ? F.attachments : []);
      } catch (e) {
        if (!alive) return;
        setErr(e?.message || 'Failed to load bill.');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [poId]);

  const agg = useMemo(() => {
    let disc = 0, tax = 0, total = 0, taxable = 0;
    for (const L of lines) {
      const qty = Number(L.qty || 0);
      const unit = Number(L.unit_price || 0);
      const dtype = String(L.discount_type || 'NONE').toUpperCase();
      const dval = Number(L.discount_value || 0);
      const r = Number(L.tax_pct || 0);

      let perUnitDiscount = 0;
      if (dtype === 'PERCENT') perUnitDiscount = unit * Math.min(Math.max(dval, 0), 100) / 100;
      else if (dtype === 'AMOUNT') perUnitDiscount = Math.min(Math.max(dval, 0), unit);

      const effUnit = Math.max(0, unit - perUnitDiscount);
      const subtotal = Number(L.line_subtotal ?? qty * effUnit);
      const taxAmt = isGST ? Number(L.line_tax ?? subtotal * r / 100) : 0;
      const lineTot = Number(L.line_total ?? subtotal + taxAmt);

      disc += round2(qty * perUnitDiscount);
      taxable += round2(subtotal);
      tax += round2(taxAmt);
      total += round2(lineTot);
    }
    return { discountTotal: round2(disc), taxableTotal: round2(taxable), taxTotal: round2(tax), lineTotal: round2(total) };
  }, [lines, isGST]);

  const S = {
    page: { padding: 20, fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial', color: '#111827' },
    top: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
    backBtn: { display: 'inline-flex', alignItems: 'center', gap: 8, border: '1px solid #E6E9EE', background: '#fff', borderRadius: 8, padding: '8px 12px', cursor: 'pointer' },
    titleWrap: { display: 'flex', alignItems: 'center', gap: 10 },
    title: { fontSize: 22, fontWeight: 800 },
    badge: { padding: '2px 8px', borderRadius: 999, fontSize: 12, fontWeight: 700, background: isGST ? '#ECFDF5' : '#F5F3FF', color: isGST ? '#065F46' : '#4C1D95' },

    grid: { display: 'grid', gridTemplateColumns: '1.3fr 1.3fr 0.9fr', gap: 12, marginBottom: 12 },
    card: { border: '1px solid #E6E9EE', borderRadius: 8, background: '#fff' },
    cardHead: { padding: 12, borderBottom: '1px solid #F3F4F6', fontWeight: 700 },
    cardBody: { padding: 12 },
    small: { fontSize: 12, color: '#6B7280' },

    tableCard: { border: '1px solid #E6E9EE', borderRadius: 8, background: '#fff', overflow: 'hidden' },
    th: { padding: '10px 12px', background: '#F3F4F6', borderBottom: '1px solid #E6E9EE', borderRight: '1px solid #E6E9EE', fontWeight: 700, textAlign: 'left' },
    td: { padding: '8px 12px', borderRight: '1px solid #E6E9EE' },
    tdLast: { padding: '8px 12px' },

    rightCard: { border: '1px solid #E6E9EE', borderRadius: 8, background: '#fff', padding: 12 },

    // layout below table
    layoutBelow: { display: 'grid', gridTemplateColumns: 'minmax(400px, 1fr) 380px', gap: 12, marginTop: 12 },
    fileRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid #E6E9EE', borderRadius: 8, padding: '8px 10px' },
  };

  if (loading) return <div style={{ padding: 16 }}>Loading bill…</div>;
  if (err) return <div style={{ padding: 16, color: '#B91C1C' }}>{err}</div>;
  if (!po) return <div style={{ padding: 16 }}>Bill not found.</div>;

  const poNo = po.po_number_code || po.local_purchase_po_number || `PO-${po.id}`;

  return (
    <div style={S.page}>
      {/* Top bar */}
      <div style={S.top}>
        <div style={S.titleWrap}>
          <button style={S.backBtn} onClick={() => navigate(-1)}><ArrowLeft size={16}/> Back</button>
          <div style={S.title}>Purchase Order — View</div>
          <span style={S.badge}>{isGST ? 'GST' : 'Local (NON_GST)'}</span>
        </div>
        <div />
      </div>

      {/* Header summary */}
      <div style={S.grid}>
        <div style={S.card}>
          <div style={S.cardHead}>Bill From</div>
          <div style={S.cardBody}>
            <div style={{ fontWeight: 700 }}>{po.supplier_name || '—'}</div>
            <div style={{ ...S.small, marginTop: 6 }}>
              <strong>GST/Tax ID:</strong> {po.supplier_tax_id || '—'}
            </div>
            <div style={{ ...S.small, marginTop: 6 }}>
              <strong>Address:</strong> {fmtAddress(po, 'ship_from')}
            </div>
            <div style={{ ...S.small, marginTop: 6 }}>
              <strong>Phone:</strong> {po.supplier_phone || '—'}
            </div>
          </div>
        </div>

        <div style={S.card}>
          <div style={S.cardHead}>Ship From / Ship To</div>
          <div style={S.cardBody}>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Ship From</div>
            <div style={{ marginBottom: 10 }}>{fmtAddress(po, 'ship_from')}</div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>Ship To</div>
            <div>{fmtAddress(po, 'ship_to')}</div>
          </div>
        </div>

        <div style={S.card}>
          <div style={S.cardHead}>PO Details</div>
          <div style={S.cardBody}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', rowGap: 8 }}>
              <div className="field"><div style={S.small}>PO No.</div><div>{poNo}</div></div>
              <div className="field"><div style={S.small}>PO Date</div><div>{fmtDate(po.po_date) }</div></div>
              <div className="field"><div style={S.small}>Required By</div><div>{fmtDate(po.required_by_date)}</div></div>
              <div className="field"><div style={S.small}>Valid Till</div><div>{fmtDate(po.valid_till)}</div></div>
              <div className="field"><div style={S.small}>Status</div><div style={{ fontWeight: 700, textTransform: 'capitalize' }}>{po.status || '—'}</div></div>
            </div>
          </div>
        </div>
      </div>

      {/* Lines table */}
      <div style={S.tableCard}>
        <div style={{ display: 'grid', gridTemplateColumns: isGST
          ? '40px minmax(180px,1fr) 160px 120px 140px 120px 140px'
          : '40px minmax(180px,1fr) 160px 120px 140px'
        }}>
          <div style={S.th}>No</div>
          <div style={S.th}>Items / Services</div>
          {isGST && <div style={S.th}>HSN / SAC</div>}
          <div style={S.th}>QTY</div>
          <div style={S.th}>PRICE/ITEM (₹)</div>
          {isGST && <div style={S.th}>TAX</div>}
          <div style={{ ...S.th, borderRight: 'none', textAlign: 'right' }}>AMOUNT (₹)</div>
        </div>

        {lines.length === 0 && (
          <div style={{ padding: 16, color: '#6B7280' }}>No line items.</div>
        )}

        {lines.map((L, idx) => {
          const amount = round2(Number(L.line_total ?? (Number(L.qty||0) * Number(L.unit_price||0))));
          return (
            <div
              key={L.id || idx}
              style={{
                display: 'grid',
                gridTemplateColumns: isGST
                  ? '40px minmax(180px,1fr) 160px 120px 140px 120px 140px'
                  : '40px minmax(180px,1fr) 160px 120px 140px',
                alignItems: 'center',
                borderTop: '1px solid #E6E9EE'
              }}
            >
              <div style={S.td}>{idx + 1}</div>
              <div style={S.td}>
                <div style={{ fontWeight: 600 }}>{L.product_name}</div>
                {L.description && <div style={{ fontSize: 12, color: '#6B7280' }}>{L.description}</div>}
              </div>
              {isGST && <div style={S.td}>{L.hsn || '—'}</div>}
              <div style={S.td}>{Number(L.qty || 0)}</div>
              <div style={S.td}>{INR(L.unit_price)}</div>
              {isGST && <div style={S.td}>{Number(L.tax_pct || 0)}%</div>}
              <div style={{ ...S.tdLast, textAlign: 'right', fontWeight: 700 }}>{INR(amount)}</div>
            </div>
          );
        })}

        {/* Subtotals */}
        {lines.length > 0 && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: isGST
                ? '40px minmax(180px,1fr) 160px 120px 140px 120px 140px'
                : '40px minmax(180px,1fr) 160px 120px 140px',
              alignItems: 'center',
              borderTop: '1px solid #E6E9EE',
              background: '#FAFAFA'
            }}
          >
            {/* label spans to last 3 cols */}
            <div style={{ gridColumn: isGST ? '1 / 6' : '1 / 5' }} />
            {isGST && <div style={{ padding: '8px 12px', fontWeight: 700 }}>{INR(agg.taxTotal)}</div>}
            <div style={{ ...S.tdLast, textAlign: 'right', fontWeight: 800 }}>{INR(agg.lineTotal)}</div>
          </div>
        )}
      </div>

      {/* Attachments + Totals */}
      <div style={S.layoutBelow}>
        <div>
          <div style={S.card}>
            <div style={S.cardHead}>Attachments</div>
            <div style={{ ...S.cardBody, display: 'grid', gap: 8 }}>
              {attachments.length > 0 ? attachments.map((a, i) => (
                <div key={`${a.id || a.key || i}`} style={S.fileRow}>
                  <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '70%' }}>
                    {a.name || a.attachment_name || a.key || `Attachment ${i + 1}`}
                  </div>
                  {a.attachment_url || a.key ? (
                    <a
                      href={a.attachment_url || poMediaURL(a.key)}
                      target="_blank"
                      rel="noreferrer"
                      style={{ fontWeight: 600 }}
                    >
                      View
                    </a>
                  ) : <span style={{ color: '#6B7280' }}>—</span>}
                </div>
              )) : <div style={{ color: '#6B7280' }}>No files.</div>}
            </div>
          </div>
        </div>

        <div>
          <div style={S.rightCard}>
            <div style={{ fontWeight: 800, marginBottom: 8 }}>Bill Summary</div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', rowGap: 6 }}>
              <div>Taxable Amount</div>
              <div style={{ textAlign: 'right' }}>{INR(po?.taxable_total ?? agg.taxableTotal)}</div>

              {isGST && (
                <>
                  <div>GST</div>
                  <div style={{ textAlign: 'right' }}>{INR(po?.tax_total ?? agg.taxTotal)}</div>
                </>
              )}

              {charges.map((c) => {
                const tax = isGST ? round2(Number(c.amount || 0) * Number(c.gst_rate || 0) / 100) : 0;
                return (
                  <React.Fragment key={c.id}>
                    <div>{c.label || 'Charge'}</div>
                    <div style={{ textAlign: 'right' }}>{INR(c.amount)}</div>
                    {isGST && tax > 0 && (
                      <>
                        <div style={{ color: '#374151' }}>Charge Tax</div>
                        <div style={{ textAlign: 'right' }}>{INR(tax)}</div>
                      </>
                    )}
                  </React.Fragment>
                );
              })}

              {Number(po?.bill_discount_value || 0) > 0 && (
                <>
                  <div>Bill Discount</div>
                  <div style={{ textAlign: 'right' }}>
                    -{INR(Number(po?.bill_discount_value || 0))}
                  </div>
                </>
              )}
            </div>

            <div style={{ borderTop: '1px solid #F3F4F6', marginTop: 8, paddingTop: 8,
                          display: 'grid', gridTemplateColumns: '1fr auto' }}>
              <div style={{ fontWeight: 800 }}>Total Amount</div>
              <div style={{ textAlign: 'right', fontWeight: 800 }}>
                {INR(po?.grand_total ?? agg.lineTotal)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}