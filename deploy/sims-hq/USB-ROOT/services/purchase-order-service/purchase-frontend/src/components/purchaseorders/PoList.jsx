import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getPO, updatePO, deletePO, confirmPO, cancelPO } from './poApi';
import Lines from './Lines';
import Charges from './Charges';
import Attachments from './Attachments';

export default function PoDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  // Hooks first (stable order every render)
  const [po, setPo] = useState(null);
  const [saving, setSaving] = useState(false);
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
  const draft = po?.status === 'draft';

  const load = async () => setPo(await getPO(id));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  // Guard when po is null
  useEffect(() => {
    if (!po) return;
    setForm({
      supplier_id: po.supplier_id ?? '',
      supplier_name: po.supplier_name ?? '',
      required_by_date: po.required_by_date?.slice?.(0,10) ?? '',
      valid_till: po.valid_till?.slice?.(0,10) ?? '',
      currency: po.currency ?? 'INR',
      payment_terms: po.payment_terms ?? '',
      notes_vendor: po.notes_vendor ?? '',
      notes_internal: po.notes_internal ?? '',
      ship_to_name: po.ship_to_name ?? '',
      ship_to_address: po.ship_to_address ?? '',
      qc_mode: po.qc_mode ?? 'none',
    });
  }, [po?.id]);

  const save = async () => {
    setSaving(true);
    try {
      const body = { ...form };
      if (body.required_by_date === '') delete body.required_by_date;
      if (body.valid_till === '') delete body.valid_till;
      const updated = await updatePO(po.id, body);
      setPo(updated);
    } finally { setSaving(false); }
  };

  // Early return AFTER all hooks
  if (!po) return <div className="p-card">Loading…</div>;

  return (
    <div className="space-y-4">
      <div className="p-row">
        <button className="p-btn p-btn--ghost" onClick={() => navigate('/orders')}>← Back</button>
        <div style={{ fontSize: 18, fontWeight: 600, flex: 1 }}>
          {po.po_number ? `PO ${po.po_number}` : `Draft #${po.id}`}
          <span className="p-btn p-btn--ghost" style={{ marginLeft: 8, cursor: 'default', textTransform: 'capitalize' }}>
            {po.status}
          </span>
        </div>

        {draft ? (
          <>
            <button className="p-btn p-btn--primary" onClick={save} disabled={saving}>Save Header</button>
            <button className="p-btn p-btn--primary"
              onClick={async ()=>{ await confirmPO(po.id); await load(); }}>
              Confirm
            </button>
            <button className="p-btn p-btn--ghost"
              onClick={async ()=>{ await deletePO(po.id); navigate('/orders'); }}>
              Delete Draft
            </button>
          </>
        ) : po.status === 'confirmed' ? (
          <button className="p-btn p-btn--primary"
            onClick={async ()=>{ await cancelPO(po.id); await load(); }}>
            Cancel PO
          </button>
        ) : null}
      </div>

      {/* HEADER FORM */}
      <div className="p-card" style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
        <label className="flex flex-col gap-1">
          <span className="text-sm text-gray-600">Supplier ID</span>
          <input className="p-input" disabled={!draft}
            value={form.supplier_id} onChange={(e)=>setForm({...form, supplier_id:e.target.value})}/>
        </label>
        <label className="flex flex-col gap-1" style={{ gridColumn: 'span 2 / span 2' }}>
          <span className="text-sm text-gray-600">Supplier Name (snapshot)</span>
          <input className="p-input" disabled={!draft}
            value={form.supplier_name} onChange={(e)=>setForm({...form, supplier_name:e.target.value})}/>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm text-gray-600">Required By</span>
          <input className="p-input" type="date" disabled={!draft}
            value={form.required_by_date} onChange={(e)=>setForm({...form, required_by_date:e.target.value})}/>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm text-gray-600">Valid Till</span>
          <input className="p-input" type="date" disabled={!draft}
            value={form.valid_till} onChange={(e)=>setForm({...form, valid_till:e.target.value})}/>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm text-gray-600">Currency</span>
          <input className="p-input" disabled={!draft}
            value={form.currency} onChange={(e)=>setForm({...form, currency:e.target.value})}/>
        </label>

        <label className="flex flex-col gap-1" style={{ gridColumn: 'span 3 / span 3' }}>
          <span className="text-sm text-gray-600">Ship To (name & address)</span>
          <div className="p-row">
            <input className="p-input" disabled={!draft}
              placeholder="Ship to name"
              value={form.ship_to_name} onChange={(e)=>setForm({...form, ship_to_name:e.target.value})}/>
            <input className="p-input" style={{ flex: 1 }} disabled={!draft}
              placeholder="Ship to address"
              value={form.ship_to_address} onChange={(e)=>setForm({...form, ship_to_address:e.target.value})}/>
          </div>
        </label>

        <label className="flex flex-col gap-1" style={{ gridColumn: 'span 2 / span 2' }}>
          <span className="text-sm text-gray-600">Vendor Notes</span>
          <input className="p-input" disabled={!draft}
            value={form.notes_vendor} onChange={(e)=>setForm({...form, notes_vendor:e.target.value})}/>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm text-gray-600">Internal Notes</span>
          <input className="p-input" disabled={!draft}
            value={form.notes_internal} onChange={(e)=>setForm({...form, notes_internal:e.target.value})}/>
        </label>
      </div>

      {/* SUB-SECTIONS */}
      <Lines po={po} onChanged={load} />
      <Charges po={po} onChanged={load} />
      <Attachments po={po} onChanged={load} />

      {/* TOTALS */}
      <div className="p-row" style={{ gap: 12, flexWrap: 'wrap' }}>
        <Stat label="Subtotal"     value={po.subtotal} />
        <Stat label="Discounts"    value={po.discount_total} />
        <Stat label="Charges"      value={po.charges_total} />
        <Stat label="Tax Total"    value={po.tax_total} />
        <Stat label="Grand Total"  value={po.grand_total} strong />
      </div>
    </div>
  );
}

function Stat({ label, value, strong }) {
  return (
    <div className="p-card" style={{ padding: 12 }}>
      <div className="text-sm text-gray-600">{label}</div>
      <div className={`text-lg ${strong ? 'font-semibold' : ''}`}>{(value ?? 0).toFixed?.(2) ?? value}</div>
    </div>
  );
}