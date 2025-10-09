// services/settings-service/settings-frontend/src/pages/Company.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  listCompanies,
  createCompany,
  updateCompany,
  deleteCompany,
  uploadCompanyLogo,
  companyLogoURL,
} from '../api.js';

/* ========= Tailwind tokens (kept in-file) ========= */
const WRAP     = 'p-6';
const CARD     = 'max-w-6xl mx-auto bg-white shadow-sm ring-1 ring-gray-200 rounded-xl p-6';
const SECTION  = 'border-b pb-6 mb-6';
const GRID3    = 'grid grid-cols-1 md:grid-cols-3 gap-6';
const GRID_COL = 'md:col-span-2';
const LABEL    = 'text-sm font-medium text-gray-700';
const INPUT    = 'mt-1 block w-full rounded-md border border-gray-300 bg-white p-2 focus:outline-none focus:ring-2 focus:ring-blue-500';
const TEXTAREA = 'mt-1 block w-full rounded-md border border-gray-300 bg-white p-2 min-h-[110px] focus:outline-none focus:ring-2 focus:ring-blue-500';
const BTN      = 'inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium';
const BTN_P    = `${BTN} text-white bg-blue-600 hover:bg-blue-700`;
const DZ       = 'flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-lg py-10 text-gray-500 hover:bg-gray-50 cursor-pointer';

/* ========= small building blocks ========= */
function Row({ label, required, children }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
      <label className={LABEL}>
        {label} {required ? <span className="text-red-500">*</span> : null}
      </label>
      <div className={GRID_COL}>{children}</div>
    </div>
  );
}
const Text = ({ value, onChange, ...rest }) => (
  <input className={INPUT} value={value ?? ''} onChange={e => onChange(e.target.value)} {...rest} />
);

/* ========= page ========= */
export default function CompanyPage() {
  const [loading, setLoading] = useState(true);
  const [saving,  setSaving]  = useState(false);
  const [error,   setError]   = useState('');
  const [id,      setId]      = useState(null);

  // Logo upload (preview-only for now; backend field not defined yet)
  const [logoPreview, setLogoPreview] = useState('');
  const [logoFile, setLogoFile] = useState(null);
  const fileRef = useRef(null);

  // one-company form state
  const [f, setF] = useState({
    name: '',
    logo_key: '',
    business_type: '',
    gstin: '', pan: '', cin: '', tan: '',
    phone: '', email: '', website: '',
    contact_name: '', contact_phone: '', contact_email: '',
    alt_contact_name: '', alt_contact_phone: '', alt_contact_email: '',
    physical_address_line1: '', physical_address_line2: '',
    physical_city: '', physical_state: '', physical_state_code: '', physical_postal_code: '', physical_country: 'IN',
    billing_same_as_physical: true,
    billing_address_line1: '', billing_address_line2: '',
    billing_city: '', billing_state: '', billing_state_code: '', billing_postal_code: '', billing_country: 'IN',
    bank_name: '', branch_name: '', account_name: '', account_number: '', ifsc_code: '', swift_code: '', upi_id: '',
    created_by_name: '',
  });
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  // keep billing in sync while checkbox is ON
  const billingDisabled = useMemo(() => f.billing_same_as_physical, [f.billing_same_as_physical]);
  useEffect(() => {
    if (!billingDisabled) return;
    setF(prev => ({
      ...prev,
      billing_address_line1: prev.physical_address_line1,
      billing_address_line2: prev.physical_address_line2,
      billing_city:          prev.physical_city,
      billing_state:         prev.physical_state,
      billing_state_code:    prev.physical_state_code,
      billing_postal_code:   prev.physical_postal_code,
      billing_country:       prev.physical_country || 'IN',
    }));
  }, [
    billingDisabled,
    f.physical_address_line1, f.physical_address_line2,
    f.physical_city, f.physical_state, f.physical_state_code, f.physical_postal_code, f.physical_country,
  ]);

  // load the single company (first row) – empty form if none
  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const resp = await listCompanies({ limit: 1 });
        const row = resp?.rows?.[0];
                if (row) {
          setId(row.id);
          setF(v => ({ ...v, ...row }));
          if (row.logo_key) setLogoPreview(companyLogoURL(row.logo_key));
        }
      } catch (e) {
        console.error(e);
        setError('Failed to load company');
      } finally { setLoading(false); }
    })();
  }, []);

  /* ===== logo handlers (preview only) ===== */
  const onLogoFile = (file) => {
    if (!file) return;
    setLogoFile(file);
    const reader = new FileReader();
    reader.onload = e => setLogoPreview(String(e.target.result || ''));
    reader.readAsDataURL(file);
  };
  const onDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) onLogoFile(file);
  };
  const onDragOver = (e) => e.preventDefault();
  const clearLogo = () => {
    setLogoFile(null); setLogoPreview('');
    set('logo_key', '');
    if (fileRef.current) fileRef.current.value = '';
  };

  /* ===== submit / delete ===== */
  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!f.name?.trim()) { setError('Company name is required'); return; }
    if (f.gstin && f.gstin.length !== 15) {
      if (!confirm('GSTIN length looks off. Continue anyway?')) return;
    }
    try {
      setSaving(true);
      const payload = { ...f };

      if (id) {
        // Existing company: upload first (if any), then update fields
        if (logoFile) {
          const up = await uploadCompanyLogo(logoFile, { companyId: id });
          payload.logo_key = up?.key || payload.logo_key;
          setLogoPreview(companyLogoURL(payload.logo_key));
        }
        await updateCompany(id, payload);
      } else {
        // New company: create first to get ID
        const res = await createCompany(payload);
        const newId = res?.id;
        if (newId) setId(newId);
        // If a logo was chosen, upload and then patch logo_key
        if (logoFile && newId) {
          const up = await uploadCompanyLogo(logoFile, { companyId: newId });
          const key = up?.key || '';
          if (key) {
            await updateCompany(newId, { logo_key: key });
            setF(p => ({ ...p, logo_key: key }));
            setLogoPreview(companyLogoURL(key));
          }
        }
      }
      alert('Saved!');
    } catch (e2) {
      console.error(e2);
      setError(e2?.message || 'Save failed');
      if (e2?.status === 409) alert('Duplicate GSTIN or PAN');
    } finally { setSaving(false); }
  };

  const onDelete = async () => {
    if (!id) return;
    if (!confirm('Delete this company profile?')) return;
    try {
      await deleteCompany(id);
      setId(null);
      setF({
        name: '', business_type: '', gstin: '', pan: '', cin: '', tan: '',
        phone: '', email: '', website: '',
        contact_name: '', contact_phone: '', contact_email: '',
        alt_contact_name: '', alt_contact_phone: '', alt_contact_email: '',
        physical_address_line1: '', physical_address_line2: '',
        physical_city: '', physical_state: '', physical_state_code: '', physical_postal_code: '', physical_country: 'IN',
        billing_same_as_physical: true,
        billing_address_line1: '', billing_address_line2: '',
        billing_city: '', billing_state: '', billing_state_code: '', billing_postal_code: '', billing_country: 'IN',
        bank_name: '', branch_name: '', account_name: '', account_number: '', ifsc_code: '', swift_code: '', upi_id: '',
        created_by_name: '',
      });
      clearLogo();
      alert('Deleted');
    } catch (e) { console.error(e); setError(e?.message || 'Delete failed'); }
  };

  if (loading) return <div className="p-6">Loading company…</div>;

  return (
    <div className={WRAP}>
      <div className={CARD}>
        <div className="mb-6">
          <h1 className="text-2xl md:text-3xl font-semibold">Company Profile</h1>
         
        </div>

        {error && <div className="mb-4 rounded-md bg-red-50 text-red-700 px-3 py-2">{error}</div>}

        <form onSubmit={onSubmit} className="space-y-8">
          {/* ===== Logo + Basic ===== */}
          <div className={SECTION}>
            <div className={GRID3}>
              {/* Logo box */}
              <div>
                <div className={`${LABEL} mb-2`}>Company Logo</div>
                {!logoPreview ? (
                  <div
                    className={`${DZ} aspect-square`}
                    onDrop={onDrop}
                    onDragOver={onDragOver}
                    onClick={() => fileRef.current?.click()}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5"
                        d="M3 15a4 4 0 014-4h1m4-4h5a2 2 0 012 2v10a2 2 0 01-2 2H7m8-6l-3 3-2-2-4 4" />
                    </svg>
                    <div className="text-sm">
                      <span className="font-medium text-gray-700">Browse</span> or drag &amp; drop
                    </div>
                    <div className="text-xs text-gray-400">PNG/JPG — square works best</div>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => onLogoFile(e.target.files?.[0])}
                    />
                  </div>
                ) : (
                  <div className="relative aspect-square rounded-lg ring-1 ring-gray-200 overflow-hidden">
                    <img src={logoPreview} alt="Company logo" className="h-full w-full object-contain bg-white p-4" />
                    <button
                      type="button"
                      onClick={clearLogo}
                      className="absolute top-2 right-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              {/* Basic fields */}
              <div className="md:col-span-2">
                <Row label="Company Name" required>
                  <Text value={f.name} onChange={v => set('name', v)} placeholder="Acme Pvt Ltd" />
                </Row>
                <Row label="Business Type">
                  <select className={INPUT} value={f.business_type} onChange={e => set('business_type', e.target.value)}>
                    <option value="">— Select —</option>
                    <option value="corp">Corporation</option>
                    <option value="llc">LLC</option>
                    <option value="partnership">Partnership</option>
                    <option value="s_corp">S-Corp</option>
                    <option value="sole_prop">Sole Proprietor</option>
                    <option value="other">Other</option>
                  </select>
                </Row>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <div className={LABEL}>GSTIN</div>
                    <Text value={f.gstin} onChange={v => set('gstin', v.toUpperCase())} maxLength={15} placeholder="22AAAAA0000A1Z5" />
                  </div>
                  <div>
                    <div className={LABEL}>PAN</div>
                    <Text value={f.pan} onChange={v => set('pan', v.toUpperCase())} maxLength={10} placeholder="ABCDE1234F" />
                  </div>
                  <div>
                    <div className={LABEL}>CIN</div>
                    <Text value={f.cin} onChange={v => set('cin', v.toUpperCase())} placeholder="U12345KA2010PTC012345" />
                  </div>
                  <div>
                    <div className={LABEL}>TAN</div>
                    <Text value={f.tan} onChange={v => set('tan', v.toUpperCase())} maxLength={10} placeholder="BLRA00000A" />
                  </div>
                  <div>
                    <div className={LABEL}>Email</div>
                    <Text type="email" value={f.email} onChange={v => set('email', v)} placeholder="accounts@acme.in" />
                  </div>
                  <div>
                    <div className={LABEL}>Phone</div>
                    <Text value={f.phone} onChange={v => set('phone', v)} placeholder="+91 98XXXXXX" />
                  </div>
                  <div className="md:col-span-3">
                    <div className={LABEL}>Website</div>
                    <Text value={f.website} onChange={v => set('website', v)} placeholder="https://acme.in" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ===== Contacts ===== */}
          <div className={SECTION}>
            <h2 className="text-lg font-medium mb-4">Contacts</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <div className="mb-3 text-sm font-medium text-gray-700">Primary</div>
                <Row label="Name"><Text value={f.contact_name} onChange={v => set('contact_name', v)} placeholder="Person Name" /></Row>
                <Row label="Email"><Text type="email" value={f.contact_email} onChange={v => set('contact_email', v)} placeholder="person@acme.in" /></Row>
                <Row label="Phone"><Text value={f.contact_phone} onChange={v => set('contact_phone', v)} placeholder="+91 …" /></Row>
              </div>
              <div>
                <div className="mb-3 text-sm font-medium text-gray-700">Alternate</div>
                <Row label="Name"><Text value={f.alt_contact_name} onChange={v => set('alt_contact_name', v)} /></Row>
                <Row label="Email"><Text type="email" value={f.alt_contact_email} onChange={v => set('alt_contact_email', v)} /></Row>
                <Row label="Phone"><Text value={f.alt_contact_phone} onChange={v => set('alt_contact_phone', v)} /></Row>
              </div>
            </div>
          </div>

          {/* ===== Addresses ===== */}
          <div className={SECTION}>
            <h2 className="text-lg font-medium mb-4">Addresses</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Physical */}
              <div>
                <div className="mb-3 text-sm font-medium text-gray-700">Physical</div>
                <Row label="Address line 1" required><Text value={f.physical_address_line1} onChange={v => set('physical_address_line1', v)} /></Row>
                <Row label="Address line 2"><Text value={f.physical_address_line2} onChange={v => set('physical_address_line2', v)} /></Row>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div><div className={LABEL}>City</div><Text value={f.physical_city} onChange={v => set('physical_city', v)} /></div>
                  <div><div className={LABEL}>State/Region</div><Text value={f.physical_state} onChange={v => set('physical_state', v)} /></div>
                  <div><div className={LABEL}>Postal / Zip</div><Text value={f.physical_postal_code} onChange={v => set('physical_postal_code', v)} maxLength={6} /></div>
                  <div><div className={LABEL}>GST State Code</div><Text value={f.physical_state_code} onChange={v => set('physical_state_code', v.toUpperCase())} maxLength={2} /></div>
                  <div><div className={LABEL}>Country</div><Text value={f.physical_country} onChange={v => set('physical_country', v.toUpperCase())} maxLength={2} /></div>
                </div>
              </div>

              {/* Billing */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div className="text-sm font-medium text-gray-700">Billing</div>
                  <label className="inline-flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4"
                      checked={!!f.billing_same_as_physical}
                      onChange={e => set('billing_same_as_physical', e.target.checked)}
                    />
                    Same as physical
                  </label>
                </div>
                <Row label="Address line 1"><Text value={f.billing_address_line1} onChange={v => set('billing_address_line1', v)} disabled={billingDisabled} /></Row>
                <Row label="Address line 2"><Text value={f.billing_address_line2} onChange={v => set('billing_address_line2', v)} disabled={billingDisabled} /></Row>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div><div className={LABEL}>City</div><Text value={f.billing_city} onChange={v => set('billing_city', v)} disabled={billingDisabled} /></div>
                  <div><div className={LABEL}>State/Region</div><Text value={f.billing_state} onChange={v => set('billing_state', v)} disabled={billingDisabled} /></div>
                  <div><div className={LABEL}>Postal / Zip</div><Text value={f.billing_postal_code} onChange={v => set('billing_postal_code', v)} disabled={billingDisabled} maxLength={6} /></div>
                  <div><div className={LABEL}>GST State Code</div><Text value={f.billing_state_code} onChange={v => set('billing_state_code', v.toUpperCase())} disabled={billingDisabled} maxLength={2} /></div>
                  <div><div className={LABEL}>Country</div><Text value={f.billing_country} onChange={v => set('billing_country', v.toUpperCase())} disabled={billingDisabled} maxLength={2} /></div>
                </div>
              </div>
            </div>
          </div>

          {/* ===== Bank / Payments ===== */}
          <div className={SECTION}>
            <h2 className="text-lg font-medium mb-4">Bank / Payments</h2>
            <Row label="Bank Name"><Text value={f.bank_name} onChange={v => set('bank_name', v)} /></Row>
            <Row label="Branch Name"><Text value={f.branch_name} onChange={v => set('branch_name', v)} /></Row>
            <Row label="Account Name"><Text value={f.account_name} onChange={v => set('account_name', v)} /></Row>
            <Row label="Account Number"><Text value={f.account_number} onChange={v => set('account_number', v)} /></Row>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div><div className={LABEL}>IFSC</div><Text value={f.ifsc_code} onChange={v => set('ifsc_code', v.toUpperCase())} maxLength={11} /></div>
              <div><div className={LABEL}>SWIFT</div><Text value={f.swift_code} onChange={v => set('swift_code', v.toUpperCase())} maxLength={11} /></div>
              <div><div className={LABEL}>UPI ID</div><Text value={f.upi_id} onChange={v => set('upi_id', v)} /></div>
            </div>
          </div>

          {/* ===== Meta ===== */}
          <div className={SECTION}>
            <h2 className="text-lg font-medium mb-4">Meta</h2>
            <Row label="Created by (name)"><Text value={f.created_by_name} onChange={v => set('created_by_name', v)} placeholder="Your name" /></Row>
            <Row label="Notes"><textarea className={TEXTAREA} placeholder="Any additional information…" /></Row>
          </div>

          {/* ===== Actions ===== */}
         <div className="flex flex-wrap gap-3">
  <button type="submit" className={BTN_P} disabled={saving}>
    {saving ? 'Saving…' : 'Save'}
  </button>
</div>
        </form>
      </div>
    </div>
  );
}