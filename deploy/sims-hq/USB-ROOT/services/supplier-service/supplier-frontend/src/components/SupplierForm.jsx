import { useState, useEffect } from 'react';

export default function SupplierForm({ mode, initial, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    company_name: '',
    email: '',
    phone: '',
    website: '',
    city: '',
    country: '',
    status: 'active',
    description: '',
    company_type: '',
    tax_id: '',
    contact_first_name: '',
    contact_last_name: '',
    street: '',
    state: '',
    postal_code: '',
  });

  useEffect(() => {
    if (initial) setForm(prev => ({ ...prev, ...initial }));
  }, [initial]);

  const change = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <input className="border rounded px-3 py-2" name="company_name" placeholder="Company name" value={form.company_name} onChange={change} required />
        <input className="border rounded px-3 py-2" name="email" placeholder="Email" value={form.email} onChange={change} required />
        <input className="border rounded px-3 py-2" name="phone" placeholder="Phone" value={form.phone} onChange={change} />
        <input className="border rounded px-3 py-2" name="website" placeholder="Website" value={form.website} onChange={change} />
        <input className="border rounded px-3 py-2" name="company_type" placeholder="Company type" value={form.company_type} onChange={change} />
        <input className="border rounded px-3 py-2" name="tax_id" placeholder="Tax ID" value={form.tax_id} onChange={change} />
        <input className="border rounded px-3 py-2" name="contact_first_name" placeholder="Contact first name" value={form.contact_first_name} onChange={change} />
        <input className="border rounded px-3 py-2" name="contact_last_name" placeholder="Contact last name" value={form.contact_last_name} onChange={change} />
        <input className="border rounded px-3 py-2" name="street" placeholder="Street" value={form.street} onChange={change} />
        <input className="border rounded px-3 py-2" name="city" placeholder="City" value={form.city} onChange={change} />
        <input className="border rounded px-3 py-2" name="state" placeholder="State" value={form.state} onChange={change} />
        <input className="border rounded px-3 py-2" name="postal_code" placeholder="Postal code" value={form.postal_code} onChange={change} />
        <input className="border rounded px-3 py-2" name="country" placeholder="Country" value={form.country} onChange={change} />
        <select className="border rounded px-3 py-2" name="status" value={form.status} onChange={change}>
          <option value="active">active</option>
          <option value="inactive">inactive</option>
          <option value="pending">pending</option>
        </select>
      </div>
      <textarea className="border rounded px-3 py-2 w-full" rows="3" name="description" placeholder="Description" value={form.description} onChange={change} />
      <div className="flex gap-2">
        <button className="px-3 py-2 rounded bg-black text-white">{mode === 'edit' ? 'Save' : 'Create'}</button>
        <button type="button" onClick={onCancel} className="px-3 py-2 rounded border">Cancel</button>
      </div>
    </form>
  );
}