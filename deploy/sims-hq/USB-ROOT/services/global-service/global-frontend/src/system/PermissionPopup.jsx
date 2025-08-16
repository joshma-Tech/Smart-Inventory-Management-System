import { useEffect, useState } from 'react';

export default function PermissionPopup() {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const [missing, setMissing] = useState(null);

  useEffect(() => {
    const onForbidden = (e) => {
      setMsg(e.detail?.message || "You don't have permission to perform this action.");
      setMissing(e.detail?.missing || null);
      setOpen(true);
    };
    window.addEventListener('app:forbidden', onForbidden);
    return () => window.removeEventListener('app:forbidden', onForbidden);
  }, []);

  if (!open) return null;

  // inline styles so we don’t rely on Tailwind in the shell
  const wrap = {
    position: 'fixed',
    top: 0, right: 0, bottom: 0, left: 0,
    zIndex: 2147483647, // higher than any modal
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };
  const overlay = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, background: 'rgba(0,0,0,0.5)' };
  const panel = {
    position: 'relative',
    background: '#fff',
    borderRadius: 12,
    boxShadow: '0 10px 40px rgba(0,0,0,0.2)',
    width: '90%',
    maxWidth: 440,
    padding: 20,
  };
  const closeBtn = { border: 'none', background: 'transparent', fontSize: 18, cursor: 'pointer' };
  const okBtn = { padding: '8px 14px', background: '#111827', color: '#fff', borderRadius: 8, border: 'none', cursor: 'pointer' };

  return (
    <div style={wrap}>
      <div style={overlay} onClick={() => setOpen(false)} />
      <div style={panel} role="dialog" aria-modal="true">
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <h3 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Permission required</h3>
          <button onClick={() => setOpen(false)} style={closeBtn} aria-label="Close">✕</button>
        </div>
        <p style={{ color: '#374151', margin: '8px 0' }}>
          {msg || "You don't have permission to perform this action."}
        </p>
        {missing && (
          <p style={{ color: '#6B7280', fontSize: 13, marginTop: 6 }}>
            Missing permission: <code style={{ background:'#F3F4F6', padding:'2px 6px', borderRadius:6 }}>{missing}</code>
          </p>
        )}
        <p style={{ color: '#6B7280', fontSize: 13, marginTop: 10 }}>
          Contact an administrator to request access.
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
          <button onClick={() => setOpen(false)} style={okBtn}>Okay</button>
        </div>
      </div>
    </div>
  );
}