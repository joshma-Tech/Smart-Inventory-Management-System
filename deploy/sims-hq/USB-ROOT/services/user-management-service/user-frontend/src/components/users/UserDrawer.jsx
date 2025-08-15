// src/components/users/UserDrawer.jsx
import { useEffect, useState } from 'react';

export default function UserDrawer({ open, onClose, onSave, designations, user }) {
  const [form, setForm] = useState({
    firstName: '', lastName: '', username: '', password: '',
    designationId: '', departmentId: '', branchId: '',
    phoneNumber: '', email: '', dob: '', gender: 'male',
  });
  const [saving, setSaving] = useState(false);
  // optional local only
  const [profileFile, setProfileFile] = useState(null);

  useEffect(() => {
    if (!open) return;
    setForm({
      firstName: user?.firstName || '',
      lastName:  user?.lastName  || '',
      username:  user?.username  || '',
      password:  '',
      designationId: user?.designationId || '',
      departmentId: user?.departmentId || '',
      branchId: user?.branchId || '',
      phoneNumber: user?.phoneNumber || '',
      email: user?.email || '',
      dob: user?.dob || '',
      gender: user?.gender || 'male',
    });
    setProfileFile(null);
  }, [open, user]);

  const update = (k, v) => setForm(s => ({ ...s, [k]: v }));

  const submit = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const payload = { ...form };
      if (!payload.password) delete payload.password; // don’t send empty on edit
      // numeric ids
      ['designationId','departmentId','branchId'].forEach(k => {
        if (payload[k] === '' || payload[k] == null) delete payload[k];
        else payload[k] = Number(payload[k]);
      });
      // NOTE: profileFile not sent yet (API not defined)
      await onSave(payload);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={['um-drawer', open ? 'is-open' : ''].join(' ')}>
      <div className="backdrop" onClick={onClose} />
      <div className="panel">
        <div className="hd">
          <div className="font-semibold">{user ? 'Edit user' : 'Add user'}</div>
          <button className="text-gray-500 hover:text-black" onClick={onClose}>✕</button>
        </div>

        <div className="bd space-y-4">
          <div>
            <div className="um-field-label">Profile photo (optional)</div>
            <input type="file" accept="image/*" onChange={e=>setProfileFile(e.target.files?.[0] || null)} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="First name">
              <input className="w-full border rounded-lg px-3 py-2"
                     value={form.firstName}
                     onChange={e=>update('firstName', e.target.value)} />
            </Field>
            <Field label="Last name">
              <input className="w-full border rounded-lg px-3 py-2"
                     value={form.lastName}
                     onChange={e=>update('lastName', e.target.value)} />
            </Field>

            <Field label="Designation *">
              <select
                className="w-full border rounded-lg px-3 py-2"
                value={form.designationId}
                onChange={e=>update('designationId', e.target.value)}
              >
                <option value="">-- Select --</option>
                {designations.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </Field>

            <Field label="Department ID (optional)">
              <input className="w-full border rounded-lg px-3 py-2"
                     value={form.departmentId}
                     onChange={e=>update('departmentId', e.target.value)} />
            </Field>

            <Field label="Branch ID (optional)">
              <input className="w-full border rounded-lg px-3 py-2"
                     value={form.branchId}
                     onChange={e=>update('branchId', e.target.value)} />
            </Field>

            <Field label="Phone *">
              <input className="w-full border rounded-lg px-3 py-2"
                     value={form.phoneNumber}
                     onChange={e=>update('phoneNumber', e.target.value)} />
            </Field>

            <Field label="Email (optional)">
              <input className="w-full border rounded-lg px-3 py-2"
                     value={form.email}
                     onChange={e=>update('email', e.target.value)} />
            </Field>

            <Field label="DOB (optional)">
              <input type="date" className="w-full border rounded-lg px-3 py-2"
                     value={form.dob || ''}
                     onChange={e=>update('dob', e.target.value)} />
            </Field>

            <Field label="Gender *">
              <select className="w-full border rounded-lg px-3 py-2"
                      value={form.gender}
                      onChange={e=>update('gender', e.target.value)}>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </Field>

            <Field label="Username *">
              <input className="w-full border rounded-lg px-3 py-2"
                     value={form.username}
                     onChange={e=>update('username', e.target.value)} />
            </Field>

            <Field label={user ? 'New Password (optional)' : 'Password *'}>
              <input type="password"
                     className="w-full border rounded-lg px-3 py-2"
                     value={form.password}
                     onChange={e=>update('password', e.target.value)} />
            </Field>
          </div>
        </div>

        <div className="ft">
          <button className="px-3 py-2 rounded border" onClick={onClose}>Cancel</button>
          <button
            className="px-3 py-2 rounded bg-black text-white disabled:opacity-50"
            onClick={submit}
            disabled={saving}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <div className="um-field-label">{label}</div>
      {children}
    </label>
  );
}