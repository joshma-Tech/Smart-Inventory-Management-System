// services/.../src/pages/CustomerForm.jsx
import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Upload, Image as ImageIcon, PlusCircle, Trash2, Save, Link as LinkIcon, CheckCircle2, X
} from 'lucide-react';
import {
  getCustomer,
  createCustomer,
  updateCustomer,
  uploadCustomerImage,
  customerMediaURL,
  CUSTOMER_BASE,
} from '../api.js';

/* ───────────────────────────────────────────
   Local request helper (mirrors api.js behavior)
   ─────────────────────────────────────────── */
function toQS(params = {}) {
  const pruned = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  );
  const qs = new URLSearchParams(pruned).toString();
  return qs ? `?${qs}` : '';
}
async function req(path, { base = CUSTOMER_BASE, method = 'GET', body, headers, params, signal } = {}) {
  const url = `${base}${path}${toQS(params)}`;
  const isForm = body instanceof FormData;
  const res = await fetch(url, {
    method,
    credentials: 'include',
    headers: {
      ...(!isForm && body ? { 'Content-Type': 'application/json' } : {}),
      ...(headers || {}),
    },
    body: isForm ? body : body ? JSON.stringify(body) : undefined,
    signal,
  });
  if (!res.ok) {
    let text = ''; try { text = await res.text(); } catch {}
    const err = new Error(text || `Request failed: ${res.status}`);
    err.status = res.status;
    throw err;
  }
  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json') ? res.json() : null;
}

/* ───────────────────────────────────────────
   Child endpoints
   ─────────────────────────────────────────── */
// Branches
const listBranches        = (customer_id)         => req('/branch/list', { params: { customer_id } });
const createBranch        = (body)                => req('/branch/create', { method: 'POST', body });
const updateBranchReq     = (id, body)            => req(`/branch/update/${encodeURIComponent(id)}`, { method:'PUT', body });
const deleteBranch        = (id)                  => req(`/branch/delete/${encodeURIComponent(id)}`, { method:'DELETE' });

// Shipping locations
const listShipLocs        = (branch_id)           => req('/shipping/list', { params: { branch_id } });
const createShipLoc       = (body)                => req('/shipping/create', { method: 'POST', body });
const updateShipLoc       = (id, body)            => req(`/shipping/update/${encodeURIComponent(id)}`, { method:'PUT', body });
const deleteShipLoc       = (id)                  => req(`/shipping/delete/${encodeURIComponent(id)}`, { method:'DELETE' });

// Contacts + links
const listContacts        = (customer_id)         => req('/contact/list', { params: { customer_id } });
const createContactAPI    = (body)                => req('/contact/create', { method: 'POST', body });
const deleteContact       = (id)                  => req(`/contact/delete/${encodeURIComponent(id)}`, { method:'DELETE' });
const linkContactToBranch = (body)                => req('/contact/link', { method: 'POST', body });
const unlinkContactBranch = (body)                => req('/contact/unlink', { method: 'POST', body });
const listContactLinks    = (customer_id)         => req('/contact/links', { params: { customer_id } });

/* ───────────────────────────────────────────
   Styles
   ─────────────────────────────────────────── */
const S = {
  page:  { padding: 0, fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto' },
  sheet: { padding: 24 }, // inside the modal card from Customer.jsx
  head:  { display:'flex', alignItems:'center', gap:10, marginBottom: 12 },
  title: { fontSize: 24, fontWeight: 800, letterSpacing: '.2px' },
  btn:   { display:'inline-flex', alignItems:'center', gap:8, cursor:'pointer',
           padding:'10px 14px', border:'1px solid #e5e7eb', borderRadius:12,
           fontSize:14, fontWeight:700, background:'#fff', color:'#111827' },
  primary:{ padding:'10px 16px', borderRadius:12, border:'none', background:'#111827', color:'#fff',
            fontWeight:800, display:'inline-flex', alignItems:'center', gap:8, cursor:'pointer' },
  danger:{ display:'inline-grid', placeItems:'center', width:36, height:36, borderRadius:10, color:'#ef4444',
           border:'none', background:'transparent', cursor:'pointer' },

  grid: { display:'grid', gridTemplateColumns:'280px 1fr', gap:18, alignItems:'start' },
  left: { display:'flex', flexDirection:'column', alignItems:'center', gap:12 },

  drop:  { width:200, height:200, borderRadius:16, border:'2px dashed #d1d5db', background:'#f8fafc',
           display:'grid', placeItems:'center', overflow:'hidden', position:'relative', transition:'border-color .15s' },
  dropHover: { borderColor:'#93c5fd', background:'#f0f9ff' },
  dropImg: { width:'100%', height:'100%', objectFit:'cover' },
  dropRemove: { position:'absolute', top:8, right:8, display:'inline-grid', placeItems:'center',
                width:28, height:28, borderRadius:8, background:'rgba(17,24,39,.75)', color:'#fff',
                cursor:'pointer', border:'1px solid rgba(255,255,255,.2)' },

  upBtn:{ padding:'10px 14px', border:'1px solid #d1d5db', background:'#f9fafb', borderRadius:8, fontWeight:700, cursor:'pointer' },

  formGrid2:{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 },
  formGrid3:{ display:'grid', gridTemplateColumns:'repeat(3, minmax(0, 1fr))', gap:14 },
  field:{ display:'flex', flexDirection:'column', gap:6 },
  label:{ fontSize:12, color:'#6b7280', fontWeight:600 },
  req:{ color:'#dc2626', marginLeft:4 },
  input:{ height:44, padding:'0 12px', border:'1px solid #e5e7eb', borderRadius:8, background:'#fff' },
  area:{ minHeight:90, padding:'10px 12px', border:'1px solid #e5e7eb', borderRadius:8, background:'#fff' },

  section:{ marginTop:22, display:'flex', flexDirection:'column', gap:12 },
  pill:{ display:'inline-flex', alignItems:'center', gap:10, padding:'10px 16px', background:'#eef2f7',
         border:'1px solid #e7edf6', borderRadius:9999, fontWeight:700 },

  card:{ border:'1px solid #e5e7eb', borderRadius:12, padding:12, background:'#fff', boxShadow:'0 3px 12px rgba(2,6,23,.05)' },
  h6:{ fontWeight:800, fontSize:14, color:'#0f172a' },
  help:{ fontSize:12, color:'#6b7280' },
  controls:{ display:'flex', gap:10, alignItems:'center', flexWrap:'wrap' },
  ok:{ color:'#065f46', fontWeight:700, fontSize:14, display:'inline-flex', alignItems:'center', gap:6 },
  error:{ color:'#b91c1c', fontWeight:600, fontSize:14 },
  chip:{ justifySelf:'end', padding:'4px 10px', fontSize:12, borderRadius:9999, border:'1px solid #dbe3ee', background:'#fff' },
};

/* ───────────────────────────────────────────
   Utilities
   ─────────────────────────────────────────── */
const unwrapArr = (r) => r?.rows || r?.data?.rows || r?.data || r || [];
const idFrom = (r) => r?.id ?? r?.data?.id ?? r?.row?.id ?? r?.data?.row?.id ?? null;

/* ───────────────────────────────────────────
   CustomerForm (single sheet)
   ─────────────────────────────────────────── */
export default function CustomerForm({ customerId: propId = null, embedded = false, onClose }) {
  const navigate = useNavigate();
  const params = typeof useParams === 'function' ? useParams() : {};
  const routeId = params?.id && params.id !== 'new' ? params.id : null;

  const [customerId, setCustomerId] = useState(propId ?? routeId);
  const isEdit = !!customerId;

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Basics
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState('active');
  const [notes, setNotes] = useState('');
  const [logoKey, setLogoKey] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [dropHover, setDropHover] = useState(false);
  const MAX_IMG = 5 * 1024 * 1024; // 5MB soft limit
  const fileRef = useRef(null);
const onDragOver = (e) => e.preventDefault();
const clearLogo = () => {
  setPreview('');
  setFile(null);
  setLogoKey('');
  if (fileRef.current) fileRef.current.value = '';
};

  // Branches
  const [branches, setBranches] = useState([]); // each { ... , shipping_locations: [] }
  const [addingBranch, setAddingBranch] = useState(false);
  const [bForm, setBForm] = useState({
    branch_code:'', name:'', phone:'', email:'',
    address_line1:'', address_line2:'', city:'', state:'', postal_code:'', country:'',
    credit_limit:'0.00', credit_days:'0', on_credit_hold:false,
    is_primary:false, status:'active',
  });

  // Shipping (per-branch temp forms)
  const [shipFormByBranch, setShipFormByBranch] = useState(new Map()); // branchId -> form
  const [shipOpen, setShipOpen] = useState(new Map());                 // branchId -> bool

  // Contacts + links
  const [contacts, setContacts] = useState([]);
  const [links, setLinks] = useState(new Map()); // key: `${contactId}|${branchId}` -> { is_primary }
  const [addingContact, setAddingContact] = useState(false);
  const [cForm, setCForm] = useState({ name:'', phone:'', email:'', role:'' });

  const close = () => { if (onClose) onClose(); else navigate(-1); };

  /* ===== load if editing ===== */
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!isEdit) return;
      setLoading(true); setErr(''); setMsg('');
      try {
        const r = await getCustomer(customerId, { include: 'branches,contacts' });
        const row = r?.row || r?.data?.row || r || {};
        if (!alive) return;
        setCustomerId(row.id);
        setCode(row.code || '');
        setName(row.name || '');
        setStatus(row.status || 'active');
        setNotes(row.notes || '');
        setLogoKey(row.customer_logo || '');

        // branches (+ ship)
        const br = Array.isArray(row.branches) ? row.branches
                 : Array.isArray(row.customer_branches) ? row.customer_branches : [];
        const withShip = await Promise.all(
          br.map(async (b) => {
            const ship = Array.isArray(b.shipping_locations)
              ? b.shipping_locations
              : unwrapArr(await listShipLocs(b.id)).filter(Boolean);
            return { ...b, shipping_locations: ship };
          })
        );
        setBranches(withShip);

        // contacts
        const ct = Array.isArray(row.contacts) ? row.contacts : unwrapArr(await listContacts(row.id));
        setContacts(ct);

        // links
        try {
          const lk = unwrapArr(await listContactLinks(row.id));
          const m = new Map();
          lk.forEach(x => m.set(`${x.contact_id}|${x.branch_id}`, { is_primary: !!x.is_primary }));
          setLinks(m);
        } catch {}

        setMsg('Loaded.');
      } catch (e) {
        setErr(e?.message || 'Failed to load customer');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [isEdit, customerId]);

  /* ===== image pick/drag ===== */
  const applyFile = (f) => {
    if (!f) { setFile(null); setPreview(''); return; }
    if (!f.type?.startsWith('image/')) { setErr('Please select an image file.'); return; }
    if (f.size > MAX_IMG) { setErr('Image too large (max 5MB).'); return; }
    setErr('');
    setFile(f);
    try { if (preview) URL.revokeObjectURL(preview); } catch {}
    setPreview(URL.createObjectURL(f));
  };
  const onPickFile = (f) => applyFile(f || null);
  const onDrop = (e) => {
    e.preventDefault(); e.stopPropagation();
    setDropHover(false);
    const f = e.dataTransfer?.files?.[0]; if (f) applyFile(f);
  };

  /* ===== helpers ===== */
  const refreshBranches = useCallback(async (cid) => {
    const r = await listBranches(cid);
    const arr = unwrapArr(r);
    const filled = await Promise.all(
      arr.map(async (b) => {
        const ship = Array.isArray(b.shipping_locations) ? b.shipping_locations : unwrapArr(await listShipLocs(b.id));
        return { ...b, shipping_locations: ship };
      })
    );
    setBranches(filled);
  }, []);

  const refreshContacts = useCallback(async (cid) => {
    const ct = unwrapArr(await listContacts(cid));
    setContacts(ct);
    try {
      const lk = unwrapArr(await listContactLinks(cid));
      const m = new Map();
      lk.forEach(x => m.set(`${x.contact_id}|${x.branch_id}`, { is_primary: !!x.is_primary }));
      setLinks(m);
    } catch {}
  }, []);

  /* ===== SAVE (single button) ===== */
  const saveAll = async () => {
    if (!name.trim() || !code.trim()) {
      setErr('Code and Name are required.'); setMsg(''); return;
    }
    setLoading(true); setErr(''); setMsg('');
    try {
      // 1) Create/update customer + logo
      let finalLogo = logoKey;
      const payload = {
        code: code.trim(),
        name: name.trim(),
        status: status || 'active',
        notes: notes || '',
        customer_logo: finalLogo || null,
      };

      if (isEdit) {
        if (file) {
          const up = await uploadCustomerImage(file, { customerId });
          if (!up?.key) throw new Error('Logo upload failed');
          finalLogo = up.key;
          await updateCustomer(customerId, { ...payload, customer_logo: finalLogo });
          setLogoKey(up.key || '');
        } else {
          await updateCustomer(customerId, payload);
        }
      } else {
        // create first (no logo), then upload if chosen
        const r = await createCustomer({ ...payload, customer_logo: null });
        const id = idFrom(r);
        if (!id) throw new Error('No ID returned from create');
        setCustomerId(id);
        if (file) {
          const up = await uploadCustomerImage(file, { customerId: id });
          if (up?.key) { await updateCustomer(id, { customer_logo: up.key }); setLogoKey(up.key || ''); }
        }
      }

      const cid = isEdit ? customerId : (await (async () => {
        // ensure latest id is in state before using
        return new Promise((resolve) => setTimeout(() => resolve(customerId || null), 0));
      })());

      // 2) Commit any open "Add Branch" form
      if ((addingBranch) && cid && bForm.branch_code.trim() && bForm.name.trim()) {
        await createBranch({ ...bForm, customer_id: cid });
        setAddingBranch(false);
        setBForm({
          branch_code:'', name:'', phone:'', email:'',
          address_line1:'', address_line2:'', city:'', state:'', postal_code:'', country:'',
          credit_limit:'0.00', credit_days:'0', on_credit_hold:false, is_primary:false, status:'active',
        });
      }

      // 3) Commit any open shipping add forms
      for (const [branchId, open] of shipOpen.entries()) {
        if (!open) continue;
        const form = shipFormByBranch.get(branchId);
        if (!form) continue;
        const required = ['label','address_line1','city','state','postal_code','country'];
        const ok = required.every(k => String(form[k] || '').trim());
        if (ok) {
          await createShipLoc({ branch_id: branchId, ...form });
        }
      }
      // reset ship UI flags
      setShipOpen(new Map());
      setShipFormByBranch(new Map());

      // 4) Commit any open "Add Contact" form
      if (addingContact && cid && cForm.name.trim()) {
        await createContactAPI({ customer_id: cid, ...cForm });
        setAddingContact(false);
        setCForm({ name:'', phone:'', email:'', role:'' });
      }

      // 5) Refresh data
      const finalId = customerId || cid;
      if (finalId) {
        await Promise.all([refreshBranches(finalId), refreshContacts(finalId)]);
      }

      setMsg('Saved.');
    } catch (e) {
      setErr(e?.message || 'Save failed');
    } finally {
      setLoading(false);
    }
  };

  /* ========= Branch edit helpers ========= */
  const setBranchField = (id, key, val) => {
    setBranches(prev => prev.map(b => b.id === id ? ({ ...b, [key]: val }) : b));
  };
  const saveBranch = async (b) => {
    if (!b?.id) return;
    setLoading(true); setErr(''); setMsg('');
    try {
      const payload = {
        branch_code: b.branch_code, name: b.name, phone: b.phone, email: b.email,
        address_line1: b.address_line1, address_line2: b.address_line2, city: b.city, state: b.state,
        postal_code: b.postal_code, country: b.country,
        credit_limit: b.credit_limit, credit_days: b.credit_days,
        on_credit_hold: !!b.on_credit_hold, is_primary: !!b.is_primary, status: b.status || 'active',
      };
      await updateBranchReq(b.id, payload);
      await refreshBranches(customerId);
      setMsg('Branch saved.');
    } catch (e) {
      setErr(e?.message || 'Failed to save branch');
    } finally {
      setLoading(false);
    }
  };

  /* ========= Shipping helpers ========= */
  const openShipForm = (branchId) => {
    setShipOpen(m => new Map(m).set(branchId, true));
    setShipFormByBranch(m => {
      const n = new Map(m);
      if (!n.has(branchId)) {
        n.set(branchId, {
          label:'', address_line1:'', address_line2:'', city:'', state:'', postal_code:'', country:'',
          phone:'', is_default:false,
        });
      }
      return n;
    });
  };
  const setShipField = (branchId, key, val) => {
    setShipFormByBranch(m => {
      const n = new Map(m);
      const cur = n.get(branchId) || {};
      n.set(branchId, { ...cur, [key]: val });
      return n;
    });
  };
  const submitShip = async (branchId) => {
    const form = shipFormByBranch.get(branchId) || {};
    const required = ['label','address_line1','city','state','postal_code','country'];
    for (const k of required) {
      if (!String(form[k] || '').trim()) { setErr(`Shipping: ${k.replace('_',' ')} is required`); return; }
    }
    setLoading(true); setErr(''); setMsg('');
    try {
      await createShipLoc({ branch_id: branchId, ...form });
      const sl = unwrapArr(await listShipLocs(branchId));
      setBranches(prev => prev.map(b => b.id === branchId ? { ...b, shipping_locations: sl } : b));
      setShipOpen(m => new Map(m).set(branchId, false));
      setMsg('Shipping location added.');
    } catch (e) {
      setErr(e?.message || 'Failed to add shipping location');
    } finally {
      setLoading(false);
    }
  };
  const removeShip = async (branchId, ship) => {
    if (!ship?.id) return;
    if (!confirm(`Delete shipping location "${ship.label}"?`)) return;
    setLoading(true); setErr(''); setMsg('');
    try {
      await deleteShipLoc(ship.id);
      const sl = unwrapArr(await listShipLocs(branchId));
      setBranches(prev => prev.map(b => b.id === branchId ? { ...b, shipping_locations: sl } : b));
      setMsg('Shipping location deleted.');
    } catch (e) {
      setErr(e?.message || 'Delete failed');
    } finally {
      setLoading(false);
    }
  };

  /* ========= Branch create ========= */
  const submitBranch = async () => {
    if (!customerId) { setErr('Save customer basics first.'); return; }
    if (!bForm.branch_code.trim() || !bForm.name.trim()) {
      setErr('Branch Code and Name are required.'); return;
    }
    setLoading(true); setErr(''); setMsg('');
    try {
      await createBranch({ ...bForm, customer_id: customerId });
      await refreshBranches(customerId);
      setBForm({
        branch_code:'', name:'', phone:'', email:'',
        address_line1:'', address_line2:'', city:'', state:'', postal_code:'', country:'',
        credit_limit:'0.00', credit_days:'0', on_credit_hold:false, is_primary:false, status:'active',
      });
      setAddingBranch(false);
      setMsg('Branch added.');
    } catch (e) {
      setErr(e?.message || 'Failed to add branch');
    } finally {
      setLoading(false);
    }
  };
  const removeBranch = async (b) => {
    if (!b?.id) return;
    if (!confirm(`Delete branch "${b.name || b.branch_code}"?`)) return;
    setLoading(true); setErr(''); setMsg('');
    try {
      await deleteBranch(b.id);
      await refreshBranches(customerId);
      setMsg('Branch deleted.');
    } catch (e) {
      setErr(e?.message || 'Delete failed');
    } finally {
      setLoading(false);
    }
  };

  /* ========= Contacts + links ========= */
  const submitContact = async () => {
    if (!customerId) { setErr('Save customer basics first.'); return; }
    if (!cForm.name.trim()) { setErr('Contact name is required.'); return; }
    setLoading(true); setErr(''); setMsg('');
    try {
      await createContactAPI({ customer_id: customerId, ...cForm });
      await refreshContacts(customerId);
      setCForm({ name:'', phone:'', email:'', role:'' });
      setAddingContact(false);
      setMsg('Contact added.');
    } catch (e) {
      setErr(e?.message || 'Failed to add contact');
    } finally {
      setLoading(false);
    }
  };
  const removeContact = async (c) => {
    if (!c?.id) return;
    if (!confirm(`Delete contact "${c.name || `#${c.id}`}"?`)) return;
    setLoading(true); setErr(''); setMsg('');
    try {
      await deleteContact(c.id);
      await refreshContacts(customerId);
      setMsg('Contact deleted.');
    } catch (e) {
      setErr(e?.message || 'Delete failed');
    } finally {
      setLoading(false);
    }
  };
  const isLinked = (contactId, branchId) => links.has(`${contactId}|${branchId}`);
  const isPrimary = (contactId, branchId) => !!links.get(`${contactId}|${branchId}`)?.is_primary;

  const toggleLink = async (contactId, branchId) => {
    if (!customerId) return;
    setLoading(true); setErr(''); setMsg('');
    try {
      if (isLinked(contactId, branchId)) {
        await unlinkContactBranch({ contact_id: contactId, branch_id: branchId });
      } else {
        await linkContactToBranch({ contact_id: contactId, branch_id: branchId, is_primary: false });
      }
      await refreshContacts(customerId);
      setMsg('Links updated.');
    } catch (e) {
      setErr(e?.message || 'Update link failed');
    } finally {
      setLoading(false);
    }
  };
  const setPrimaryForBranch = async (contactId, branchId) => {
    if (!customerId) return;
    setLoading(true); setErr(''); setMsg('');
    try {
      await linkContactToBranch({ contact_id: contactId, branch_id: branchId, is_primary: true });
      await refreshContacts(customerId);
      setMsg('Primary contact set.');
    } catch (e) {
      setErr(e?.message || 'Failed to set primary');
    } finally {
      setLoading(false);
    }
  };

  const primaryBranchId = useMemo(() => branches.find(b => !!b.is_primary)?.id || null, [branches]); // (kept if needed for future)

  return (
    <div className="um-page" style={S.page}>
      <div style={S.sheet}>
        {/* Header */}
        <div style={S.head}>
          <button style={S.btn} onClick={close}><ArrowLeft size={18}/> Back</button>
          <div style={{ flex:1 }} />
          <button style={S.primary} onClick={saveAll} disabled={loading || !name.trim() || !code.trim()}>
            <Save size={18}/> Save
          </button>
        </div>

        <div className="um-title" style={S.title}>{isEdit ? 'Edit Customer' : 'New Customer'}</div>

        {/* Basics */}
        <div className="um-dialog" style={S.grid}>
          {/* Left: Logo dropzone */}
          <div style={S.left}>
  <div className="text-sm font-medium text-gray-700 self-start">Customer Logo</div>

  {!preview && !logoKey ? (
    <div
      className="flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-lg py-10 px-6 text-gray-500 hover:bg-gray-50 cursor-pointer aspect-square w-52"
      onDrop={onDrop}
      onDragOver={onDragOver}
      onClick={() => fileRef.current?.click()}
      title="Browse or drag & drop"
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
        onChange={(e) => onPickFile(e.target.files?.[0] || null)}
      />
    </div>
  ) : (
    <div className="relative aspect-square w-52 rounded-lg ring-1 ring-gray-200 overflow-hidden bg-white">
      <img
        src={preview || customerMediaURL(logoKey)}
        alt="Customer logo"
        className="h-full w-full object-contain p-4 bg-white"
      />
      <button
        type="button"
        onClick={clearLogo}
        className="absolute top-2 right-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700"
        title="Remove"
      >
        Remove
      </button>
    </div>
  )}
</div>

          {/* Right: Fields */}
          <div className="um-right">
            <div className="um-form-grid" style={S.formGrid2}>
              <label style={S.field}>
                <div style={S.label}>Name<span style={S.req}>*</span></div>
                <input style={S.input} value={name} onChange={e=>setName(e.target.value)} placeholder="Customer name" />
              </label>
              <label style={S.field}>
                <div style={S.label}>Code<span style={S.req}>*</span></div>
                <input style={S.input} value={code} onChange={e=>setCode(e.target.value)} placeholder="Unique code" />
              </label>
              <label style={S.field}>
                <div style={S.label}>Status</div>
                <select style={S.input} value={status} onChange={e=>setStatus(e.target.value)}>
                  <option value="active">active</option>
                  <option value="inactive">inactive</option>
                </select>
              </label>
              <div />
              <label style={{ ...S.field, gridColumn:'1 / -1' }}>
                <div style={S.label}>Short note</div>
                <textarea style={S.area} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Optional notes…" />
              </label>
              <div style={{ gridColumn:'1 / -1', ...S.help }}>
                Validation: Name + Code required (Code unique). Status defaults to <b>active</b>.
              </div>
            </div>
          </div>
        </div>

        {/* Messages */}
        <div style={{ marginTop:10 }}>
          {msg ? <div style={S.ok}><CheckCircle2 size={16}/> {msg}</div> : null}
          {err ? <div style={S.error}>{err}</div> : null}
        </div>

        {/* Branches */}
        <div style={S.section}>
          <div className="um-dept-pill" style={S.pill}>
            Branches {customerId ? <span className="count" style={S.chip}>{branches.length}</span> : null}
          </div>

          {!customerId && <div style={S.help}>Save the customer first to add branches.</div>}

          {/* Branch cards (all columns) */}
          <div className="um-list" style={{ display:'flex', flexDirection:'column', gap:12 }}>
            {branches.map((b) => (
              <div key={b.id} style={S.card}>
                {/* Top strip */}
                <div style={{ display:'grid', gridTemplateColumns:'1fr auto auto', alignItems:'center', gap:10 }}>
                  <div style={{ fontWeight:900 }}>
                    {b.name || `Branch #${b.id}`} {b.branch_code ? <span style={{ color:'#6b7280' }}>({b.branch_code})</span> : null}
                    {b.is_primary ? <> · <span style={{ color:'#065f46', fontWeight:800 }}>PRIMARY</span></> : null}
                  </div>
                  <div style={S.chip}>#{b.id}</div>
                  <button title="Delete" style={S.danger} onClick={() => removeBranch(b)}>
                    <Trash2 size={18}/>
                  </button>
                </div>

                {/* Editable grid */}
                <div style={{ ...S.formGrid3, marginTop:10 }}>
                  <label style={S.field}>
                    <div style={S.label}>Branch Code<span style={S.req}>*</span></div>
                    <input style={S.input} value={b.branch_code || ''} onChange={e=>setBranchField(b.id,'branch_code', e.target.value)} />
                  </label>
                  <label style={S.field}>
                    <div style={S.label}>Branch Name<span style={S.req}>*</span></div>
                    <input style={S.input} value={b.name || ''} onChange={e=>setBranchField(b.id,'name', e.target.value)} />
                  </label>
                  <label style={S.field}>
                    <div style={S.label}>Status</div>
                    <select style={S.input} value={b.status || 'active'} onChange={e=>setBranchField(b.id,'status', e.target.value)}>
                      <option value="active">active</option>
                      <option value="inactive">inactive</option>
                    </select>
                  </label>

                  <label style={S.field}>
                    <div style={S.label}>Phone</div>
                    <input style={S.input} value={b.phone || ''} onChange={e=>setBranchField(b.id,'phone', e.target.value)} />
                  </label>
                  <label style={S.field}>
                    <div style={S.label}>Email</div>
                    <input style={S.input} value={b.email || ''} onChange={e=>setBranchField(b.id,'email', e.target.value)} />
                  </label>
                  <label style={{ ...S.field, flexDirection:'row', alignItems:'center', gap:8 }}>
                    <input type="checkbox" checked={!!b.is_primary} onChange={e=>setBranchField(b.id,'is_primary', e.target.checked)} />
                    <span className="um-label" style={S.label}>Primary Branch</span>
                  </label>

                  <label style={S.field}>
                    <div style={S.label}>Address Line 1</div>
                    <input style={S.input} value={b.address_line1 || ''} onChange={e=>setBranchField(b.id,'address_line1', e.target.value)} />
                  </label>
                  <label style={S.field}>
                    <div style={S.label}>Address Line 2</div>
                    <input style={S.input} value={b.address_line2 || ''} onChange={e=>setBranchField(b.id,'address_line2', e.target.value)} />
                  </label>
                  <div />

                  <label style={S.field}>
                    <div style={S.label}>City</div>
                    <input style={S.input} value={b.city || ''} onChange={e=>setBranchField(b.id,'city', e.target.value)} />
                  </label>
                  <label style={S.field}>
                    <div style={S.label}>State</div>
                    <input style={S.input} value={b.state || ''} onChange={e=>setBranchField(b.id,'state', e.target.value)} />
                  </label>
                  <label style={S.field}>
                    <div style={S.label}>Postal Code</div>
                    <input style={S.input} value={b.postal_code || ''} onChange={e=>setBranchField(b.id,'postal_code', e.target.value)} />
                  </label>

                  <label style={S.field}>
                    <div style={S.label}>Country (ISO 2)</div>
                    <input style={S.input} value={b.country || ''} onChange={e=>setBranchField(b.id,'country', e.target.value)} />
                  </label>
                  <label style={S.field}>
                    <div style={S.label}>Credit Limit</div>
                    <input type="number" step="0.01" style={S.input} value={b.credit_limit ?? '0.00'} onChange={e=>setBranchField(b.id,'credit_limit', e.target.value)} />
                  </label>
                  <label style={S.field}>
                    <div style={S.label}>Credit Days</div>
                    <input type="number" step="1" style={S.input} value={b.credit_days ?? '0'} onChange={e=>setBranchField(b.id,'credit_days', e.target.value)} />
                  </label>

                  <label style={{ ...S.field, flexDirection:'row', alignItems:'center', gap:8 }}>
                    <input type="checkbox" checked={!!b.on_credit_hold} onChange={e=>setBranchField(b.id,'on_credit_hold', e.target.checked)} />
                    <span className="um-label" style={S.label}>On Credit Hold</span>
                  </label>
                </div>

                {/* Save branch */}
                <div style={{ ...S.controls, marginTop:10 }}>
                  <button className="btn sm" style={S.primary} onClick={()=> saveBranch(b)}>
                    <Save size={16}/> Save Branch
                  </button>
                </div>

                {/* Shipping locations */}
                <div style={{ ...S.card, marginTop:12 }}>
                  <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                    <div style={S.h6}>Shipping Locations</div>
                    <button className="btn sm" style={S.btn} onClick={() => openShipForm(b.id)}>
                      <PlusCircle size={16}/> Add
                    </button>
                  </div>

                  {(b.shipping_locations || []).length === 0 ? (
                    <div style={{ ...S.help, marginTop:8 }}>No shipping locations yet.</div>
                  ) : (
                    <div style={{ marginTop:8, display:'flex', flexDirection:'column', gap:8 }}>
                      {b.shipping_locations.map(sl => (
                        <div key={sl.id} style={{ display:'grid', gridTemplateColumns:'1fr auto 36px', alignItems:'center', gap:10, padding:'8px 12px',
                                                   background:'#eef2f7', border:'1px solid #e7edf6', borderRadius:9999 }}>
                          <div>
                            <div style={{ fontWeight:700 }}>
                              {sl.label} {sl.is_default ? <span style={{ color:'#065f46', fontWeight:800 }}>· DEFAULT</span> : null}
                            </div>
                            <div style={{ ...S.help, marginTop:2 }}>
                              {[sl.address_line1, sl.address_line2, sl.city, sl.state, sl.postal_code, sl.country].filter(Boolean).join(', ') || '—'}
                              {sl.phone ? ` · ${sl.phone}` : ''}
                            </div>
                          </div>
                          <div style={S.chip}>#{sl.id}</div>
                          <button title="Delete" style={S.danger} onClick={() => removeShip(b.id, sl)}>
                            <Trash2 size={18}/>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* inline add form per-branch */}
                  {shipOpen.get(b.id) && (
                    <div style={{ ...S.card, marginTop:10 }}>
                      <div style={S.h6}>Add Shipping Location</div>
                      <div style={{ ...S.formGrid3, marginTop:8 }}>
                        <label style={S.field}>
                          <div style={S.label}>Label<span style={S.req}>*</span></div>
                          <input style={S.input} value={(shipFormByBranch.get(b.id)||{}).label||''}
                                 onChange={(e)=>setShipField(b.id,'label',e.target.value)} />
                        </label>
                        <label style={S.field}>
                          <div style={S.label}>Phone</div>
                          <input style={S.input} value={(shipFormByBranch.get(b.id)||{}).phone||''}
                                 onChange={(e)=>setShipField(b.id,'phone',e.target.value)} />
                        </label>
                        <div />

                        <label style={S.field}>
                          <div style={S.label}>Address Line 1<span style={S.req}>*</span></div>
                          <input style={S.input} value={(shipFormByBranch.get(b.id)||{}).address_line1||''}
                                 onChange={(e)=>setShipField(b.id,'address_line1',e.target.value)} />
                        </label>
                        <label style={S.field}>
                          <div style={S.label}>Address Line 2</div>
                          <input style={S.input} value={(shipFormByBranch.get(b.id)||{}).address_line2||''}
                                 onChange={(e)=>setShipField(b.id,'address_line2',e.target.value)} />
                        </label>
                        <div />

                        <label style={S.field}>
                          <div style={S.label}>City<span style={S.req}>*</span></div>
                          <input style={S.input} value={(shipFormByBranch.get(b.id)||{}).city||''}
                                 onChange={(e)=>setShipField(b.id,'city',e.target.value)} />
                        </label>
                        <label style={S.field}>
                          <div style={S.label}>State<span style={S.req}>*</span></div>
                          <input style={S.input} value={(shipFormByBranch.get(b.id)||{}).state||''}
                                 onChange={(e)=>setShipField(b.id,'state',e.target.value)} />
                        </label>
                        <label style={S.field}>
                          <div style={S.label}>Postal Code<span style={S.req}>*</span></div>
                          <input style={S.input} value={(shipFormByBranch.get(b.id)||{}).postal_code||''}
                                 onChange={(e)=>setShipField(b.id,'postal_code',e.target.value)} />
                        </label>

                        <label style={S.field}>
                          <div style={S.label}>Country (ISO 2)<span style={S.req}>*</span></div>
                          <input style={S.input} value={(shipFormByBranch.get(b.id)||{}).country||''}
                                 onChange={(e)=>setShipField(b.id,'country',e.target.value)} placeholder="IN, NZ, ..." />
                        </label>
                        <label style={{ ...S.field, flexDirection:'row', alignItems:'center', gap:8 }}>
                          <input type="checkbox"
                                 checked={!!(shipFormByBranch.get(b.id)||{}).is_default}
                                 onChange={(e)=>setShipField(b.id,'is_default',e.target.checked)} />
                          <span className="um-label" style={S.label}>Default Location</span>
                        </label>
                        <div />
                      </div>
                      <div style={{ ...S.controls, marginTop:10 }}>
                        <button className="btn sm" style={S.btn} onClick={() => setShipOpen(m => new Map(m).set(b.id, false))}>Cancel</button>
                        <button className="btn sm primary" style={S.primary} onClick={()=>submitShip(b.id)}>Save Shipping Location</button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Add Branch form */}
          {customerId && !addingBranch && (
            <div>
              <button className="btn sm" style={S.btn} onClick={()=>setAddingBranch(true)}>
                <PlusCircle size={16}/> Add Branch
              </button>
            </div>
          )}

          {addingBranch && (
            <div style={S.card}>
              <div style={S.h6}>New Branch</div>
              <div style={{ ...S.formGrid3, marginTop:8 }}>
                <label style={S.field}>
                  <div style={S.label}>Branch Code<span style={S.req}>*</span></div>
                  <input style={S.input} value={bForm.branch_code} onChange={e=>setBForm(f=>({ ...f, branch_code:e.target.value }))}/>
                </label>
                <label style={S.field}>
                  <div style={S.label}>Branch Name<span style={S.req}>*</span></div>
                  <input style={S.input} value={bForm.name} onChange={e=>setBForm(f=>({ ...f, name:e.target.value }))}/>
                </label>
                <label style={S.field}>
                  <div style={S.label}>Status</div>
                  <select style={S.input} value={bForm.status} onChange={e=>setBForm(f=>({ ...f, status:e.target.value }))}>
                    <option value="active">active</option>
                    <option value="inactive">inactive</option>
                  </select>
                </label>

                <label style={S.field}>
                  <div style={S.label}>Phone</div>
                  <input style={S.input} value={bForm.phone} onChange={e=>setBForm(f=>({ ...f, phone:e.target.value }))}/>
                </label>
                <label style={S.field}>
                  <div style={S.label}>Email</div>
                  <input style={S.input} value={bForm.email} onChange={e=>setBForm(f=>({ ...f, email:e.target.value }))}/>
                </label>
                <label style={{ ...S.field, flexDirection:'row', alignItems:'center', gap:8 }}>
                  <input type="checkbox" checked={bForm.is_primary}
                         onChange={e=>setBForm(f=>({ ...f, is_primary:e.target.checked }))}/>
                  <span className="um-label" style={S.label}>Primary Branch</span>
                </label>

                <label style={S.field}>
                  <div style={S.label}>Address Line 1</div>
                  <input style={S.input} value={bForm.address_line1} onChange={e=>setBForm(f=>({ ...f, address_line1:e.target.value }))}/>
                </label>
                <label style={S.field}>
                  <div style={S.label}>Address Line 2</div>
                  <input style={S.input} value={bForm.address_line2} onChange={e=>setBForm(f=>({ ...f, address_line2:e.target.value }))}/>
                </label>
                <div />

                <label style={S.field}>
                  <div style={S.label}>City</div>
                  <input style={S.input} value={bForm.city} onChange={e=>setBForm(f=>({ ...f, city:e.target.value }))}/>
                </label>
                <label style={S.field}>
                  <div style={S.label}>State</div>
                  <input style={S.input} value={bForm.state} onChange={e=>setBForm(f=>({ ...f, state:e.target.value }))}/>
                </label>
                <label style={S.field}>
                  <div style={S.label}>Postal Code</div>
                  <input style={S.input} value={bForm.postal_code} onChange={e=>setBForm(f=>({ ...f, postal_code:e.target.value }))}/>
                </label>

                <label style={S.field}>
                  <div style={S.label}>Country (ISO 2)</div>
                  <input style={S.input} value={bForm.country} onChange={e=>setBForm(f=>({ ...f, country:e.target.value }))}/>
                </label>
                <label style={S.field}>
                  <div style={S.label}>Credit Limit</div>
                  <input type="number" step="0.01" style={S.input} value={bForm.credit_limit}
                         onChange={e=>setBForm(f=>({ ...f, credit_limit:e.target.value }))}/>
                </label>
                <label style={S.field}>
                  <div style={S.label}>Credit Days</div>
                  <input type="number" step="1" style={S.input} value={bForm.credit_days}
                         onChange={e=>setBForm(f=>({ ...f, credit_days:e.target.value }))}/>
                </label>

                <label style={{ ...S.field, flexDirection:'row', alignItems:'center', gap:8 }}>
                  <input type="checkbox" checked={bForm.on_credit_hold}
                         onChange={e=>setBForm(f=>({ ...f, on_credit_hold:e.target.checked }))}/>
                  <span className="um-label" style={S.label}>On Credit Hold</span>
                </label>
              </div>
              <div style={{ ...S.controls, marginTop:10 }}>
                <button className="btn sm" style={S.btn} onClick={()=>{ setAddingBranch(false); }}>
                  Cancel
                </button>
                <button className="btn sm primary" style={S.primary} onClick={submitBranch}>
                  <Save size={16}/> Save Branch
                </button>
              </div>
              <div style={{ ...S.help, marginTop:8 }}>
                Validation: <b>branch_code</b> and <b>name</b> required. Only one <b>Primary Branch</b> per customer.
              </div>
            </div>
          )}
        </div>

        {/* Contacts & linking */}
        <div style={S.section}>
          <div className="um-dept-pill" style={S.pill}>
            Contacts {customerId ? <span className="count" style={S.chip}>{contacts.length}</span> : null}
          </div>

          {!customerId && <div style={S.help}>Save the customer first to add contacts.</div>}

          {/* List */}
          <div className="um-list" style={{ display:'flex', flexDirection:'column', gap:12 }}>
            {contacts.map((c) => (
              <div key={c.id} style={S.card}>
                <div style={{ display:'grid', gridTemplateColumns:'1fr auto 36px', alignItems:'center', gap:10 }}>
                  <div style={{ fontWeight:900 }}>
                    {c.name || `Contact #${c.id}`} {c.role ? <span style={{ color:'#6b7280' }}>· {c.role}</span> : null}
                  </div>
                  <div style={S.chip}>#{c.id}</div>
                  <button title="Delete" style={S.danger} onClick={() => removeContact(c)}>
                    <Trash2 size={18}/>
                  </button>
                </div>
                <div style={{ ...S.formGrid3, marginTop:8 }}>
                  <label style={S.field}>
                    <div style={S.label}>Phone</div>
                    <input style={S.input} value={c.phone || ''} readOnly />
                  </label>
                  <label style={S.field}>
                    <div style={S.label}>Email</div>
                    <input style={S.input} value={c.email || ''} readOnly />
                  </label>
                  <label style={S.field}>
                    <div style={S.label}>Role</div>
                    <input style={S.input} value={c.role || ''} readOnly />
                  </label>
                </div>

                {/* Linking Matrix */}
                {branches.length > 0 ? (
                  <div style={{ ...S.card, marginTop:10 }}>
                    <div style={S.h6}><LinkIcon size={14}/> Link to Branches</div>
                    <div style={{ display:'flex', flexWrap:'wrap', gap:8, marginTop:8 }}>
                      {branches.map(b => {
                        const linked = isLinked(c.id, b.id);
                        const primary = isPrimary(c.id, b.id);
                        return (
                          <div key={b.id} style={{ display:'flex', alignItems:'center', gap:8, border:'1px solid #e5e7eb',
                                                   borderRadius:9999, padding:'6px 10px', background:'#fff' }}>
                            <label style={{ display:'inline-flex', alignItems:'center', gap:6 }}>
                              <input type="checkbox" checked={linked}
                                     onChange={() => toggleLink(c.id, b.id)} />
                              <span style={{ fontWeight:700 }}>{b.name || b.branch_code || `#${b.id}`}</span>
                            </label>
                            <label style={{ display:'inline-flex', alignItems:'center', gap:6, marginLeft:6, opacity: linked ? 1 : .4 }}>
                              <input type="radio" name={`primary-${c.id}-${b.id}`} disabled={!linked}
                                     checked={linked && primary}
                                     onChange={() => setPrimaryForBranch(c.id, b.id)} />
                              <span className="um-label" style={S.label}>Primary</span>
                            </label>
                          </div>
                        );
                      })}
                    </div>
                    <div style={{ ...S.help, marginTop:6 }}>
                      One primary contact per branch (server enforces). Uncheck to unlink.
                    </div>
                  </div>
                ) : (
                  <div style={{ ...S.help, marginTop:6 }}>Add a branch to enable linking.</div>
                )}
              </div>
            ))}
          </div>

          {/* Add Contact */}
          {customerId && !addingContact && (
            <div>
              <button className="btn sm" style={S.btn} onClick={()=>setAddingContact(true)}>
                <PlusCircle size={16}/> Add Contact
              </button>
            </div>
          )}
          {addingContact && (
            <div style={S.card}>
              <div style={S.h6}>New Contact</div>
              <div style={{ ...S.formGrid3, marginTop:8 }}>
                <label style={S.field}>
                  <div style={S.label}>Name<span style={S.req}>*</span></div>
                  <input style={S.input} value={cForm.name} onChange={e=>setCForm(f=>({ ...f, name:e.target.value }))}/>
                </label>
                <label style={S.field}>
                  <div style={S.label}>Role</div>
                  <input style={S.input} value={cForm.role} onChange={e=>setCForm(f=>({ ...f, role:e.target.value }))}/>
                </label>
                <label style={S.field}>
                  <div style={S.label}>Phone</div>
                  <input style={S.input} value={cForm.phone} onChange={e=>setCForm(f=>({ ...f, phone:e.target.value }))}/>
                </label>
                <label style={S.field}>
                  <div style={S.label}>Email</div>
                  <input style={S.input} value={cForm.email} onChange={e=>setCForm(f=>({ ...f, email:e.target.value }))}/>
                </label>
              </div>
              <div style={{ ...S.controls, marginTop:10 }}>
                <button className="btn sm" style={S.btn} onClick={()=>setAddingContact(false)}>Cancel</button>
                <button className="btn sm primary" style={S.primary} onClick={submitContact}><Save size={16}/> Save Contact</button>
              </div>
              <div style={{ ...S.help, marginTop:8 }}>
                After saving, link this contact to branches below. Only one primary per branch.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}