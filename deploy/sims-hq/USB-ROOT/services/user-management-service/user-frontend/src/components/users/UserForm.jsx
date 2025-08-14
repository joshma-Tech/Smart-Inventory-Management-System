import { useEffect, useMemo, useState } from 'react';

export default function UserForm({
  mode = 'create',                 // 'create' | 'edit'
  initial = {},                    // when editing
  designations = [],
  onSubmit,
  onCancel,
}) {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    designationId: '',
    phoneNumber: '',
    gender: 'male',
    username: '',
    password: '',                  // optional on edit
    email: '',
    dob: '',
    departmentId: '',
    branchId: '',
  });
  const [error, setError] = useState('');

  useEffect(() => {
    if (mode === 'edit' && initial?.id) {
      setForm(f => ({
        ...f,
        ...initial,
        designationId: initial.designationId ?? '',
        password: '',
      }));
    }
  }, [mode, initial]);

  const requiredFields = useMemo(
    () => ['firstName','lastName','designationId','phoneNumber','gender','username'].concat(mode === 'create' ? ['password'] : []),
    [mode]
  );

  const update = (k, v) => setForm(s => ({ ...s, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    for (const k of requiredFields) {
      if (!String(form[k] ?? '').trim()) {
        setError(`Please fill "${k}"`);
        return;
      }
    }

    const payload = { ...form };
    // On edit, if password left blank, don’t send it
    if (mode === 'edit' && !payload.password) delete payload.password;

    // Numeric IDs if present
    ['designationId','departmentId','branchId'].forEach(k => {
      if (payload[k] === '' || payload[k] === null || payload[k] === undefined) {
        delete payload[k];
      } else {
        payload[k] = Number(payload[k]);
      }
    });

    await onSubmit?.(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 p-4 bg-white rounded-xl border">
      <h3 className="text-lg font-semibold">{mode === 'create' ? 'Create User' : 'Edit User'}</h3>

      {error && <div className="text-red-600 text-sm">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <input className="border rounded px-3 py-2" placeholder="First name"
          value={form.firstName} onChange={e=>update('firstName', e.target.value)} />
        <input className="border rounded px-3 py-2" placeholder="Last name"
          value={form.lastName} onChange={e=>update('lastName', e.target.value)} />

        <select className="border rounded px-3 py-2"
          value={form.designationId}
          onChange={e=>update('designationId', e.target.value)}>
          <option value="">Select designation</option>
          {designations.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>

        <input className="border rounded px-3 py-2" placeholder="Phone"
          value={form.phoneNumber} onChange={e=>update('phoneNumber', e.target.value)} />

        <select className="border rounded px-3 py-2"
          value={form.gender} onChange={e=>update('gender', e.target.value)}>
          <option value="male">Male</option>
          <option value="female">Female</option>
          <option value="other">Other</option>
        </select>

        <input className="border rounded px-3 py-2" placeholder="Email (optional)"
          value={form.email} onChange={e=>update('email', e.target.value)} />

        <input className="border rounded px-3 py-2" type="date" placeholder="DOB (optional)"
          value={form.dob || ''} onChange={e=>update('dob', e.target.value)} />

        <input className="border rounded px-3 py-2" placeholder="Department ID (optional)"
          value={form.departmentId} onChange={e=>update('departmentId', e.target.value)} />

        <input className="border rounded px-3 py-2" placeholder="Branch ID (optional)"
          value={form.branchId} onChange={e=>update('branchId', e.target.value)} />

        <input className="border rounded px-3 py-2" placeholder="Username"
          value={form.username} onChange={e=>update('username', e.target.value)} />

        {mode === 'create' && (
          <input className="border rounded px-3 py-2" type="password" placeholder="Password"
            value={form.password} onChange={e=>update('password', e.target.value)} />
        )}
        {mode === 'edit' && (
          <input className="border rounded px-3 py-2" type="password" placeholder="(optional) New Password"
            value={form.password} onChange={e=>update('password', e.target.value)} />
        )}
      </div>

      <div className="flex gap-2">
        <button type="submit" className="px-4 py-2 rounded bg-black text-white">
          {mode === 'create' ? 'Create' : 'Save'}
        </button>
        <button type="button" onClick={onCancel} className="px-4 py-2 rounded border">
          Cancel
        </button>
      </div>
    </form>
  );
}