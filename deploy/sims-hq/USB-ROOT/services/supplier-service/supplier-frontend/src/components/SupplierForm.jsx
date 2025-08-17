import { useEffect, useState } from 'react';
import '../styles/supplier.css';

function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null; // let the icon render
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function CompanyIcon() {
  // default company/building icon (replaces the dot)
  return (
    <svg viewBox="0 0 24 24" width="64" height="64" aria-hidden="true">
      <path d="M3 21h18M5 21V7a2 2 0 0 1 2-2h5v16M12 5h5a2 2 0 0 1 2 2v14M8 10h2M8 13h2M8 16h2M15 10h2M15 13h2M15 16h2"
            fill="none" stroke="#9aa6b2" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

export default function SupplierForm({
  mode = 'create',          // 'create' | 'edit'
  initial = null,           // supplier when editing
  onSubmit,                 // async (payload)
  onCancel,                 // optional (not rendered here; close is handled by modal)
  contentOnly = true,       // this component renders content only (no modal header/footer)
  formId,                   // optional DOM id so modal footer button can submit this form
}) {
  const [form, setForm] = useState({
    company_name: '',
    email: '',
    phone: '',
    website: '',
    status: 'active',
    description: '',
    company_type: '',
    tax_id: '',
    contact_first_name: '',
    contact_last_name: '',
    street: '',
    city: '',
    state: '',
    postal_code: '',
    country: '',
    attachment_url: '',
    logo: '',
  });
  // Advanced section ON by default (address etc. are “necessary” per spec)
  const [adv, setAdv] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setForm(f => ({ ...f, ...(initial || {}) }));
    // keep advanced open if any true advanced field present
    if (initial) {
      const hasAdv =
        initial.company_type ||
        initial.contact_first_name ||
        initial.contact_last_name ||
        initial.street || initial.city || initial.state ||
        initial.postal_code || initial.country ||
        initial.description; // description is now advanced
      if (hasAdv) setAdv(true);
    }
  }, [initial]);

  const update = (k, v) => setForm(s => ({ ...s, [k]: v }));

  const submit = async (e) => {
    e?.preventDefault?.();
    setError('');
    if (!String(form.company_name).trim() || !String(form.email).trim()) {
      setError('company_name and email are required');
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      await onSubmit?.({ ...form });
    } finally {
      setSaving(false);
    }
  };

  // ---- UI ----
  const nameInitials = initials(form.company_name);
  const logo = form.attachment_url || form.logo || null;

  return (
    <form id={formId} onSubmit={submit} className="um-form" style={{ maxWidth: '100%' }}>
      <div className="um-dialog">
        {/* Left logo/initials */}
        <div className="um-left">
          <div className="um-avatar-lg" aria-label="Company logo or initials">
            {logo ? (
              <img
                src={logo}
                alt=""
                style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '9999px' }}
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            ) : (nameInitials ? nameInitials : <CompanyIcon />)}
          </div>
          <button type="button" className="um-upload-btn" disabled>Upload Logo</button>
          <input className="um-file" type="file" accept="image/*" disabled />
        </div>

        {/* Right grid */}
        <div className="um-right">
          {error && <div className="um-msg" style={{ color: '#b91c1c', marginBottom: 8 }}>{error}</div>}

          <div className="um-form-grid">
            <div className="um-field">
              <label className="um-label">Company Name <span className="req">*</span></label>
              <input
                className="um-input"
                value={form.company_name}
                onChange={(e) => update('company_name', e.target.value)}
                required
              />
            </div>

            <div className="um-field">
              <label className="um-label">Email <span className="req">*</span></label>
              <input
                className="um-input"
                type="email"
                value={form.email}
                onChange={(e) => update('email', e.target.value)}
                required
              />
            </div>

            <div className="um-field">
              <label className="um-label">Phone</label>
              <input
                className="um-input"
                value={form.phone || ''}
                onChange={(e) => update('phone', e.target.value)}
              />
            </div>

            <div className="um-field">
              <label className="um-label">Website</label>
              <input
                className="um-input"
                value={form.website || ''}
                onChange={(e) => update('website', e.target.value)}
              />
            </div>

            <div className="um-field">
              <label className="um-label">Status</label>
              <select
                className="um-select"
                value={form.status}
                onChange={(e) => update('status', e.target.value)}
              >
                <option value="active">active</option>
                <option value="inactive">inactive</option>
                <option value="pending">pending</option>
              </select>
            </div>

            {/* Tax ID moved out of Advanced, shown here */}
            <div className="um-field">
              <label className="um-label">Tax ID</label>
              <input
                className="um-input"
                value={form.tax_id || ''}
                onChange={(e) => update('tax_id', e.target.value)}
              />
            </div>
          </div>

          {/* Advanced */}
          <div className="um-adv-toggle" onClick={() => setAdv(v => !v)}>
            <input type="checkbox" readOnly checked={adv} />
            <span>Show Advanced Fields</span>
          </div>

          <div className={`um-adv-fields ${adv ? 'um-adv-on' : ''}`}>
            <div className="um-field" style={{ gridColumn: '1 / -1' }}>
              <label className="um-label">Description</label>
              <textarea
                className="um-input"
                rows={5}
                style={{ height: 'auto', minHeight: 120, padding: '10px 12px' }}
                value={form.description || ''}
                onChange={(e) => update('description', e.target.value)}
              />
            </div>

            <div className="um-field">
              <label className="um-label">Company Type</label>
              <input
                className="um-input"
                value={form.company_type || ''}
                onChange={(e) => update('company_type', e.target.value)}
              />
            </div>

            <div className="um-field">
              <label className="um-label">Contact First Name</label>
              <input
                className="um-input"
                value={form.contact_first_name || ''}
                onChange={(e) => update('contact_first_name', e.target.value)}
              />
            </div>

            <div className="um-field">
              <label className="um-label">Contact Last Name</label>
              <input
                className="um-input"
                value={form.contact_last_name || ''}
                onChange={(e) => update('contact_last_name', e.target.value)}
              />
            </div>

            <div className="um-field">
              <label className="um-label">Street</label>
              <input
                className="um-input"
                value={form.street || ''}
                onChange={(e) => update('street', e.target.value)}
              />
            </div>

            <div className="um-field">
              <label className="um-label">City</label>
              <input
                className="um-input"
                value={form.city || ''}
                onChange={(e) => update('city', e.target.value)}
              />
            </div>

            <div className="um-field">
              <label className="um-label">State</label>
              <input
                className="um-input"
                value={form.state || ''}
                onChange={(e) => update('state', e.target.value)}
              />
            </div>

            <div className="um-field">
              <label className="um-label">Postal Code</label>
              <input
                className="um-input"
                value={form.postal_code || ''}
                onChange={(e) => update('postal_code', e.target.value)}
              />
            </div>

            <div className="um-field">
              <label className="um-label">Country</label>
              <input
                className="um-input"
                value={form.country || ''}
                onChange={(e) => update('country', e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}