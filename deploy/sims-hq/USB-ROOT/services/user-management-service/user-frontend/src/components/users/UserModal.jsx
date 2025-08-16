// user-frontend/src/components/users/UserModal.jsx
import { useEffect, useRef, useState } from 'react';
import { createDepartment } from '../../api/api.js';

const FAKE_PWD = '********';

export default function UserModal({
  open, onClose, onSave, onDelete,
  designations = [], departments = [], branches = [],
  user
}) {
  const [form, setForm] = useState({
    firstName:'', lastName:'', designationId:'', departmentId:'', branchId:'',
    phoneNumber:'', email:'', dob:'', gender:'Male', username:'', password:''
  });
  const [saving, setSaving] = useState(false);
  const [advanced, setAdvanced] = useState(false);

  // dept: select existing or create new inline
  const [deptMode, setDeptMode] = useState('select'); // 'select' | 'create'
  const [newDept, setNewDept] = useState('');

  // password edit behavior
  const [pwdDirty, setPwdDirty] = useState(false);

  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    setAdvanced(false);
    setDeptMode('select');
    setNewDept('');
    setPwdDirty(false);

    setForm({
      firstName: user?.firstName || '',
      lastName:  user?.lastName  || '',
      designationId: user?.designationId || '',
      departmentId: user?.departmentId || '',
      branchId: user?.branchId || '',
      phoneNumber: user?.phoneNumber || '',
      email: user?.email || '',
      dob: user?.dob || '',
      gender: user?.gender || 'Male',
      username: user?.username || '',
      // show a fake mask when editing; empty for create
      password: user ? FAKE_PWD : '',
    });
  }, [open, user]);

  const update = (k, v) => setForm(s => ({ ...s, [k]: v }));

  const onPwdFocus = () => {
    if (!pwdDirty && form.password === FAKE_PWD) {
      setPwdDirty(true);
      setForm(s => ({ ...s, password: '' }));
    }
  };
  const onPwdChange = (e) => {
    if (!pwdDirty) setPwdDirty(true);
    setForm(s => ({ ...s, password: e.target.value }));
  };

  const submit = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const isEdit = Boolean(user?.id);
      const payload = { ...form };

      // If creating a new department inline, create first and use its id
      if (deptMode === 'create' && newDept.trim()) {
        const created = await createDepartment({ name: newDept.trim() });
        const deptId = created?.id ?? created?.data?.id;
        if (deptId) payload.departmentId = Number(deptId);
      }

      // Password rules:
      // - create: must provide; send as-is
      // - edit: only send if actually changed (pwdDirty) AND not the mask
      const pwd = String(form.password || '').trim();
      if (isEdit) {
        if (!pwdDirty || !pwd || pwd === FAKE_PWD) {
          delete payload.password; // keep old password
        } else {
          payload.password = pwd;  // send new password
        }
      } else {
        if (!pwd) { alert('Password is required'); setSaving(false); return; }
        payload.password = pwd;
      }

      // Normalize IDs → numbers; drop empties
      ['designationId','departmentId','branchId'].forEach(k=>{
        if (payload[k] === '' || payload[k] == null) delete payload[k];
        else payload[k] = Number(payload[k]);
      });

      // Ensure gender matches DB enum ('Male' | 'Female')
      if (payload.gender) {
        const g = String(payload.gender).toLowerCase();
        payload.gender = g === 'female' ? 'Female' : 'Male';
      }

      await onSave?.(payload);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="um-modal" style={{ display: open ? 'block' : 'none' }}>
      <div className="overlay" onClick={onClose} />
      <div className={"panel" + (advanced ? " um-adv-on" : "")}>
        {/* Header */}
        <div className="hd">
          <div className="title">{user ? 'Update Employee' : 'New Employee'}</div>
          <div className="actions">
            {user && (
              <button className="um-btn-icon um-btn-trash" title="Delete" onClick={onDelete}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                  <path d="M10 11v6M14 11v6"></path>
                  <path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"></path>
                </svg>
              </button>
            )}
            <button className="um-btn-icon" title="Close" onClick={onClose}>✕</button>
          </div>
        </div>

        {/* Body */}
        <div className="bd">
          <div className="um-dialog">
            {/* Left: avatar */}
            <div className="um-left">
              <div className="um-avatar-lg" onClick={()=>fileRef.current?.click()} title="Upload photo">👤</div>
              <button className="um-upload-btn" onClick={()=>fileRef.current?.click()}>Upload Photo</button>
              <input ref={fileRef} type="file" accept="image/*" className="um-file" />
            </div>

            {/* Right: two-column form */}
            <div className="um-right">
              <div className="um-form-grid">
                <div className="um-field">
                  <label className="um-label">First Name<span className="req">*</span></label>
                  <input className="um-input" value={form.firstName} onChange={e=>update('firstName', e.target.value)} />
                </div>
                <div className="um-field">
                  <label className="um-label">Last Name<span className="req">*</span></label>
                  <input className="um-input" value={form.lastName} onChange={e=>update('lastName', e.target.value)} />
                </div>

                <div className="um-field">
                  <label className="um-label">Designation<span className="req">*</span></label>
                  <select className="um-select" value={form.designationId} onChange={e=>update('designationId', e.target.value)}>
                    <option value="">-- Select --</option>
                    {designations.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>

                {/* Department: select or create */}
                {deptMode === 'select' ? (
                  <div className="um-field">
                    <label className="um-label">Department</label>
                    <div className="um-input-row">
                      <select className="um-select" value={form.departmentId} onChange={e=>update('departmentId', e.target.value)}>
                        <option value="">-- Select --</option>
                        {departments.map(d => (
                          <option key={d.id} value={d.id}>{d.name ?? d.departmentName}</option>
                        ))}
                      </select>
                      <button type="button" className="btn sm" onClick={()=>setDeptMode('create')}>+ New</button>
                    </div>
                  </div>
                ) : (
                  <div className="um-field">
                    <label className="um-label">New Department Name</label>
                    <div className="um-input-row">
                      <input className="um-input" value={newDept} onChange={e=>setNewDept(e.target.value)} placeholder="e.g., IT" />
                      <button type="button" className="btn sm" onClick={()=>{ setDeptMode('select'); setNewDept(''); }}>Use list</button>
                    </div>
                  </div>
                )}

                <div className="um-field">
                  <label className="um-label">Phone<span className="req">*</span></label>
                  <input className="um-input" value={form.phoneNumber} onChange={e=>update('phoneNumber', e.target.value)} />
                </div>
                <div className="um-field">
                  <label className="um-label">Email</label>
                  <input className="um-input" value={form.email} onChange={e=>update('email', e.target.value)} />
                </div>

                <div className="um-field">
                  <label className="um-label">DOB</label>
                  <input type="date" className="um-input" value={form.dob || ''} onChange={e=>update('dob', e.target.value)} />
                </div>
                <div className="um-field">
                  <label className="um-label">Gender<span className="req">*</span></label>
                  {/* Only Male/Female to match DB enum */}
                  <select className="um-select" value={form.gender} onChange={e=>update('gender', e.target.value)}>
                    <option>Male</option>
                    <option>Female</option>
                  </select>
                </div>

                <div className="um-field">
                  <label className="um-label">Username<span className="req">*</span></label>
                  <input className="um-input" value={form.username} onChange={e=>update('username', e.target.value)} />
                </div>
                <div className="um-field">
                  <label className="um-label">
                    {user ? 'New Password (optional)' : <>Password<span className="req">*</span></>}
                  </label>
                  <input
                    type="password"
                    className="um-input"
                    value={form.password}
                    onFocus={onPwdFocus}
                    onChange={onPwdChange}
                    placeholder={user ? '(leave as is to keep current)' : 'Set a password'}
                  />
                </div>
              </div>

              {/* Advanced toggle */}
              <label className="um-adv-toggle">
                <input type="checkbox" checked={advanced} onChange={e=>setAdvanced(e.target.checked)} />
                Show Advanced Fields
              </label>

              <div className="um-adv-fields">
                <div className="um-field">
                  <label className="um-label">Branch</label>
                  <select className="um-select" value={form.branchId} onChange={e=>update('branchId', e.target.value)}>
                    <option value="">-- Select --</option>
                    {branches.map(b => <option key={b.id} value={b.id}>{b.name || `Branch #${b.id}`}</option>)}
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="ft">
          <button className="um-save" onClick={submit} disabled={saving}>
            {saving ? 'Saving…' : (user ? 'Save' : 'Create Employee')}
          </button>
        </div>
      </div>
    </div>
  );
}