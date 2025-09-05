// src/components/purchaseorders/PoDetail.jsx
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

import {
  getPO, updatePO, deletePO, confirmPO, cancelPO, listSuppliers,
} from './poApi';
import Lines from './Lines';
// Keep these for reuse elsewhere (hidden on this screen to match mock)
// import Charges from './Charges';
// import Attachments from './Attachments';

import '../../styles/purchase.css';

export default function PoDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [po, setPo] = useState(null);
  const [saving, setSaving] = useState(false);
  const [supplierInfo, setSupplierInfo] = useState(null);

  const [form, setForm] = useState({
    supplier_id: '',
    supplier_name: '',
    required_by_date: '',
    valid_till: '',
    currency: 'INR',
    payment_terms: '',
    notes_vendor: '',
    notes_internal: '',
    ship_to_name: '',
    ship_to_address: '',
    qc_mode: 'none',
  });

  // Load PO
  useEffect(() => {
    if (!id) return;
    (async () => setPo(await getPO(id)))();
  }, [id]);

  // Sync PO → form
  useEffect(() => {
    if (!po) return;
    setForm({
      supplier_id: po.supplier_id ?? '',
      supplier_name: po.supplier_name ?? '',
      required_by_date: po.required_by_date?.slice?.(0, 10) ?? '',
      valid_till: po.valid_till?.slice?.(0, 10) ?? '',
      currency: po.currency ?? 'INR',
      payment_terms: po.payment_terms ?? '',
      notes_vendor: po.notes_vendor ?? '',
      notes_internal: po.notes_internal ?? '',
      ship_to_name: po.ship_to_name ?? '',
      ship_to_address: po.ship_to_address ?? '',
      qc_mode: po.qc_mode ?? 'none',
    });
  }, [po?.id]);

  const reload = async () => setPo(await getPO(id));

  const save = async () => {
    if (!po) return;
    if (!form.supplier_id) { 
      alert('Please select a supplier using "+ Add Party" before saving.');
      return;
    }
    setSaving(true);
    try {
      const body = { ...form };
      if (body.required_by_date === '') delete body.required_by_date;
      if (body.valid_till === '') delete body.valid_till;
      const updated = await updatePO(po.id, body);
      setPo(updated);
    } finally {
      setSaving(false);
    }
  };

  if (!id) return <div className="p-card">Invalid purchase order URL.</div>;
  if (!po) return <div className="p-card">Loading…</div>;

  const draft = po.status === 'draft';

  // Derived amounts for the right summary column
  const subtotalNum  = Number(po.subtotal ?? 0);
  const discountNum  = Number(po.discount_total ?? 0);
  const chargesNum   = Number(po.charges_total ?? 0);
  const taxableAmt   = Math.max(0, subtotalNum - discountNum + chargesNum);

  return (
    <div id="po-root" className="p-wrap">
      {/* Toolbar */}
      <div className="p-toolbar">
        <button className="p-btn" onClick={() => navigate('/purchase/orders')}>
          <ArrowLeft size={18} style={{ marginRight: 6 }} /> Back
        </button>
        <div className="p-title">
          {po.po_number ? `Create Purchase Order — PO ${po.po_number}` : 'Create Purchase Order'}
        </div>
        <div className="p-fill" />
        <button
          className="p-btn p-btn--primary"
          onClick={save}
          disabled={saving || !form.supplier_id}
          title={!form.supplier_id ? 'Select a supplier to enable save' : undefined}
        >
          Save Purchase Order
        </button>
        {draft ? (
          <>
            <button
              className="p-btn"
              disabled={!form.supplier_id}
              title={!form.supplier_id ? 'Select a supplier first' : undefined}
              onClick={async () => { await confirmPO(po.id); await reload(); }}
            >
              Confirm
            </button>
            <button
              className="p-btn"
              onClick={async () => { await deletePO(po.id); navigate('..'); }}
            >
              Delete Draft
            </button>
          </>
        ) : po.status === 'confirmed' ? (
          <button className="p-btn" onClick={async () => { await cancelPO(po.id); await reload(); }}>
            Cancel PO
          </button>
        ) : null}
      </div>

      {/* Header grid */}
      <div className="p-grid-head">
        {/* Left card: Bill/Ship + extra fields */}
        <div className="p-card">
          <div className="p-section">Bill From</div>

          {!form.supplier_id ? (
            <div
              className="p-dash bill-dash"
              style={{ width: 460, minHeight: 120, margin: '8px 0 12px 12px', marginRight: 'auto' }}
            >
              <SupplierPicker
                disabled={!draft}
                onSelect={(s) => {
                  const name =
                    s.company_name
                    || s.companyName
                    || s.display_name
                    || s.contact_name
                    || s.name
                    || s.title
                    || s.supplier_name
                    || s?.data?.company_name
                    || s?.data?.name
                    || s.email
                    || '';

                  const phone =
                    s.phone
                    || s.mobile
                    || s.phone_number
                    || s.contact_phone
                    || s.contactNumber
                    || s?.data?.phone
                    || '';

                  const email =
                    s.email
                    || s.gmail
                    || s.contact_email
                    || s.contactEmail
                    || s?.data?.email
                    || '';

                  const addrParts = [
                    s.address, s?.data?.address,
                    s.address_line1, s?.data?.address_line1,
                    s.address_line2, s?.data?.address_line2,
                    s.city, s?.data?.city,
                    s.state, s?.data?.state,
                    s.pincode || s.postal_code || s?.data?.pincode || s?.data?.postal_code,
                  ].filter(Boolean);
                  const address = addrParts.join(', ');

                  // Persist core PO fields + prefill ship-to from supplier
                  setForm((f) => ({
                    ...f,
                    supplier_id: String(s.id ?? s.supplier_id ?? ''),
                    supplier_name: name,
                    ship_to_name: name || f.ship_to_name,
                    ship_to_address: address || f.ship_to_address,
                  }));

                  // Keep richer contact info locally for display
                  setSupplierInfo({ name, phone, email, address });

                  // Persist supplier selection immediately
                  (async () => {
                    try {
                      if (po?.id) {
                        await updatePO(po.id, {
                          supplier_id: String(s.id ?? s.supplier_id ?? ''),
                          supplier_name: name,
                          ship_to_name: name || form.ship_to_name,
                          ship_to_address: address || form.ship_to_address,
                        });
                        await reload();
                      }
                    } catch (e) {
                      console.error('Failed to set supplier on PO', e);
                    }
                  })();
                }}
              />
              <div className="p-muted" style={{ marginTop: 8, fontSize: 12 }}>Pick a party to continue.</div>
            </div>
          ) : (
            <div className="p-row" style={{ gap: 12 }}>
              {/* Bill From (left) — read only details */}
              <div className="p-mini" style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>Bill From</div>
                <div>
                  <div style={{ fontWeight: 700 }}>{supplierInfo?.name || form.supplier_name}</div>
                  {(supplierInfo?.phone) && (
                    <div style={{ fontSize: 12, color: 'var(--p-muted)' }}>Phone: {supplierInfo.phone}</div>
                  )}
                  {(supplierInfo?.email) && (
                    <div style={{ fontSize: 12, color: 'var(--p-muted)' }}>Email: {supplierInfo.email}</div>
                  )}
                  {(supplierInfo?.address) && (
                    <div style={{ fontSize: 12, color: 'var(--p-muted)', marginTop: 6 }}>{supplierInfo.address}</div>
                  )}
                </div>
                {draft && (
                  <button
                    className="p-btn"
                    onClick={() => { setForm(f => ({ ...f, supplier_id: '', supplier_name: '' })); setSupplierInfo(null); }}
                  >
                    Change Party
                  </button>
                )}
              </div>

              {/* Ship From (right) — editable */}
              <div className="p-mini" style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>Ship From</div>
                <div style={{ marginBottom: 8 }}>
                  <div className="p-section" style={{ marginBottom: 4, fontWeight: 600 }}>Name</div>
                  <input
                    className="p-input"
                    disabled={!draft}
                    value={form.ship_to_name}
                    onChange={(e)=>setForm({ ...form, ship_to_name: e.target.value })}
                  />
                </div>
                <div>
                  <div className="p-section" style={{ marginBottom: 4, fontWeight: 600 }}>Address</div>
                  <textarea
                    className="p-input"
                    style={{ height: 70, paddingTop: 8, paddingBottom: 8 }}
                    disabled={!draft}
                    value={form.ship_to_address}
                    onChange={(e)=>setForm({ ...form, ship_to_address: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right card: PO meta */}
        <div className="p-card">
          <div className="p-section">PO Details</div>
          <div className="p-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
            <div>
              <div className="p-section" style={{ marginBottom: 4 }}>PO Number</div>
              <input className="p-input" value={po.po_number || `Draft #${po.id || ''}`} disabled />
            </div>
            <div className="p-row" style={{ gap: 10 }}>
              <div style={{ flex: 1 }}>
                <div className="p-section" style={{ marginBottom: 4 }}>PO Date</div>
                <input className="p-input" type="date" value={form.required_by_date} disabled />
              </div>
              <div style={{ flex: 1 }}>
                <div className="p-section" style={{ marginBottom: 4 }}>Valid Till</div>
                <input className="p-input" type="date" value={form.valid_till} disabled />
              </div>
            </div>
            <div>
              <div className="p-section" style={{ marginBottom: 4 }}>Payment Terms</div>
              <input className="p-input" disabled={!draft}
                     value={form.payment_terms}
                     onChange={(e)=>setForm({ ...form, payment_terms: e.target.value })}/>
            </div>
          </div>
        </div>
      </div>

      {/* Lines table */}
      <div className="p-card" style={{ marginTop: 12 }}>
        <Lines po={po} onChanged={reload} />
      </div>

      {/* Bottom: Notes/Terms (left) vs Right Summary (right) */}
      <div className="p-grid-bottom" style={{ marginTop: 12 }}>
        {/* Left column */}
        <div className="p-card">
          <button className="p-link" type="button">+ Add Notes</button><br/>
          <button className="p-link" type="button" style={{ marginTop: 10 }}>
            + Add Terms and Conditions
          </button>
        </div>

        {/* Right column */}
        <div className="p-card">
          <div className="p-summary">
            <div className="p-summary-row">
              <button type="button" className="p-link">+ Add Additional Charges</button>
              <div className="p-td-right">{fmt(chargesNum)}</div>
            </div>
            <div className="p-summary-row">
              <span className="p-muted">Taxable Amount</span>
              <div className="p-td-right">{fmt(taxableAmt)}</div>
            </div>
            <div className="p-summary-row">
              <button type="button" className="p-link">+ Add Discount</button>
              <div className="p-td-right">
                {discountNum > 0 ? `- ${fmt(discountNum)}` : fmt(0)}
              </div>
            </div>

            <div className="p-divider" />

            {/* Controls row */}
            <div className="p-row" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
              <label className="p-row" style={{ gap: 8 }}>
                <input type="checkbox" />
                <span className="p-muted">Auto Round Off</span>
              </label>
              <div className="p-row">
                <select className="p-input" style={{ width: 100 }}>
                  <option>+ Add</option>
                </select>
                <select className="p-input" style={{ width: 60 }}>
                  <option>₹</option>
                </select>
                <input className="p-input" style={{ width: 90 }} defaultValue="0" />
              </div>
            </div>

            {/* Total */}
            <div className="p-total">
              <div className="p-total-label">Total Amount</div>
              <div className="p-total-value">{fmt(po.grand_total)}</div>
            </div>

            {/* Signature */}
            <div className="p-row" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
              <div style={{ textAlign: 'right' }}>
                <div className="p-muted">
                  Authorized signatory for <span style={{ fontWeight: 600 }}>{po.business_name || 'Business Name'}</span>
                </div>
                <div className="p-dash" style={{ width: 260, height: 120, marginTop: 8 }}>
                  + Add Signature
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Hidden sections kept for reuse elsewhere:
      <div className="p-card" style={{ marginTop: 12 }}>
        <Charges po={po} onChanged={reload} />
      </div>
      <div className="p-card" style={{ marginTop: 12 }}>
        <Attachments po={po} onChanged={reload} />
      </div>
      */}
    </div>
  );
}

/* ---------- helpers & subcomponents ---------- */

function fmt(n) {
  const v = Number(n ?? 0);
  return `₹ ${v.toLocaleString('en-IN', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  })}`;
}

/** Searchable supplier dropdown → calls onSelect(supplier) */
function SupplierPicker({ onSelect, disabled }) {
  const [open, setOpen] = useState(true); // open immediately when Add Party is visible
  const [q, setQ] = useState('');
  const [opts, setOpts] = useState([]);
  const [busy, setBusy] = useState(false);
  const wrapRef = useRef(null);

  // close on outside click
  useEffect(() => {
    const h = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  // fetch on query (debounced)
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const res = await listSuppliers({ q, limit: 10 });

        // Normalize to an array regardless of backend shape
        let rows = [];
        if (Array.isArray(res)) rows = res;
        else if (Array.isArray(res?.data)) rows = res.data;
        else if (Array.isArray(res?.items)) rows = res.items;
        else if (Array.isArray(res?.data?.data)) rows = res.data.data;

        setOpts(Array.isArray(rows) ? rows : []);
      } finally { setBusy(false); }
    }, 220);
    return () => clearTimeout(t);
  }, [q, open]);

  return (
    <div className="sp-wrap" ref={wrapRef} style={{ width: '100%' }}>
      {!open ? (
        <button className="p-btn" disabled={disabled} onClick={() => setOpen(true)}>+ Add Party</button>
      ) : (
        <div className="sp-pop">
          <div className="p-section" style={{ marginBottom: 6 }}>Search party by name or number</div>
          <input className="p-input" autoFocus placeholder="Start typing…"
                 value={q} onChange={(e)=>setQ(e.target.value)} />
          <div className="sp-list" style={{ marginTop: 8 }}>
            {busy ? (
              <div className="sp-empty">Loading…</div>
            ) : opts.length ? (
              opts.map(s => (
                <button key={String(s.id ?? s.supplier_id)}
                        className="sp-item"
                        onClick={(e)=>{ e.preventDefault(); onSelect(s); setOpen(false); }}>
                  <div>
                    <div className="sp-name">
                      {s.company_name
                        || s.companyName
                        || s.display_name
                        || s.contact_name
                        || s.name
                        || s.supplier_name
                        || s.email
                        || s?.data?.company_name
                        || s?.data?.name
                        || `#${s.id ?? ''}`.trim() || 'Unnamed'}
                    </div>
                    {(s.phone || s.phone_number) && (
                      <div className="sp-sub">{s.phone || s.phone_number}</div>
                    )}
                  </div>
                  <div className="sp-bal">
                    ₹ {Number(s.balance ?? 0).toLocaleString('en-IN')}
                  </div>
                </button>
              ))
            ) : (
              <div className="sp-empty">No suppliers found.</div>
            )}
          </div>
          <div style={{ marginTop: 8, textAlign: 'center' }}>
            <button className="p-btn p-btn--ghost" type="button"
              onClick={() => alert('Hook this to your supplier-create flow')}>
              + Create Party
            </button>
          </div>
        </div>
      )}
    </div>
  );
}