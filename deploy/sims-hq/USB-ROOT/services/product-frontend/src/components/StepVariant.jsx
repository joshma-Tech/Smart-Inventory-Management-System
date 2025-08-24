// src/components/StepVariant.jsx
import { useEffect, useImperativeHandle, useState, forwardRef } from 'react';
import MediaUploader from './MediaUploader.jsx';
import { listVariants, createVariant, updateVariant, deleteVariant, mediaURL, listColors, createColor } from '../api';

const GW_PREFIX = '/product/media/';
const urlFromKey = (k) => (k ? GW_PREFIX + encodeURIComponent(k) : '');

const ensureMediaURL = (src) => {
  if (!src) return '';
  if (typeof src !== 'string') return '';
  if (/^https?:\/\//i.test(src)) return src;                          // already absolute

  // /product/media/<key> → normalize via mediaURL
  if (src.startsWith('/product/media/')) {
    const key = src.slice('/product/media/'.length);
    try { return mediaURL(decodeURIComponent(key)); } catch { return mediaURL(key); }
  }

  // anything else (likely a MinIO key) → build gateway URL
  return mediaURL(src);
};
const emptyEdit = () => ({
  id: null,
  colour: '',
  description: '',
  image_key: '',
  image_url: '',
  len: '',
  wid: '',
  hei: '',
});

function Chip({ label }) {
  return (
    <span style={{
      display:'inline-block', padding:'4px 8px', border:'1px solid var(--um-border)',
      background:'var(--um-pill)', borderRadius:9999, fontSize:12, lineHeight:1
    }}>{label}</span>
  );
}

function VariantCard({ v, onEdit, onDelete }) {
  const img = ensureMediaURL(v.image_url || v.image_key) || '';
  const dims = v.dimensions || {};

  return (
    <div className="card">
      <div className="card-img">
        {img ? (
          <img src={img} alt={v.colour} onError={(e)=>{e.currentTarget.style.display='none';}} />
        ) : <div className="card-ph" /> }
      </div>

      <div className="card-body">
        <div className="title" title={v.colour}>{v.colour || '—'}</div>
        <div className="meta">Variant ID #{v.id}</div>

        <div className="chips">
          {'length' in dims && <Chip label={`L: ${dims.length}`} />}
          {'width'  in dims && <Chip label={`W: ${dims.width}`} />}
          {'height' in dims && <Chip label={`H: ${dims.height}`} />}
        </div>

        <div className="actions mid">
  <button className="btn warn" onClick={() => onEdit(v)} type="button">Edit</button>
   <button className="btn danger" onClick={() => onDelete(v)} type="button">Delete</button>
</div>
      </div>
    </div>
  );
}

function ImageBox({ previewURL, setImageKey }) {
  const [preview, setPreview] = useState(previewURL ? ensureMediaURL(previewURL) : '');
  return (
    <div className="uploader">
      {preview ? (
        <img className="u-img" src={preview} alt="preview" onError={(e)=>{e.currentTarget.style.display='none';}} />
      ) : (
        <div className="u-empty">
          <div className="plus">+</div>
          <div>Upload image</div>
        </div>
      )}
      {/* Use MediaUploader in "bare" mode so no browser file text appears */}
      <div className="u-click">
        <MediaUploader bare onUploaded={(r)=>{ setImageKey(r.key); setPreview(mediaURL(r.key)); }} />
      </div>
    </div>
  );
}

function Editor({ value, onChange, onCancel, onSave, busy, colors = [], onAddColor }) {
  const patch = (p) => onChange({ ...value, ...p });
  const keep4 = (s) => (s ?? '').toString().replace(/\D/g,'').slice(0,4);

  function trySave() {
    if (!value.colour?.trim()) return alert('Colour is required');
    if (!value.id && !value.image_key) return alert('Image is required');
    onSave();
  }

  return (
    <div className="panel">
      <div className="panel-grid">
        <ImageBox
  previewURL={ensureMediaURL(value.image_key || value.image_url)}
  setImageKey={(k)=>patch({ image_key:k })}
/>
        

        <div className="panel-form">
        <label className="um-field">
            <span className="um-label">Variant colour <span className="req">*</span></span>
            <div className="um-input-row" style={{ alignItems: 'center', gap: '8px' }}>
              <select
                className="um-input color"
                style={{ flex: '0 0 220px' }}
                value={value.colour}
                onChange={(e) => patch({ colour: e.target.value })}
              >
                <option value="">— Select colour —</option>
                {colors.map((c) => (
                  <option key={c.id ?? c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                className="btn sm"
                type="button"
                onClick={async () => {
                  const added = await onAddColor?.();
                  if (added) patch({ colour: added });
                }}
              >
                + New
              </button>
            </div>
          </label>

          <label className="um-field">
            <span className="um-label">Description (optional)</span>
            <textarea className="um-input" rows={3} placeholder="Any extra info (finish, material, etc.)"
              value={value.description || ''} onChange={(e)=>patch({ description:e.target.value })} />
          </label>

          <div className="dims">
            <label className="um-field">
              <span className="um-label">Length</span>
              <input className="um-input dim" value={value.len} onChange={(e)=>patch({ len: keep4(e.target.value) })} />
            </label>
            <label className="um-field">
              <span className="um-label">Width</span>
              <input className="um-input dim" value={value.wid} onChange={(e)=>patch({ wid: keep4(e.target.value) })} />
            </label>
            <label className="um-field">
              <span className="um-label">Height</span>
              <input className="um-input dim" value={value.hei} onChange={(e)=>patch({ hei: keep4(e.target.value) })} />
            </label>
          </div>

          <div className="actions">
            <button className="btn" onClick={onCancel} disabled={busy} type="button">Cancel</button>
            <button className="btn primary" onClick={trySave} disabled={busy} type="button">Save variant</button>
          </div>
        </div>
      </div>
    </div>
  );
}

const StepVariant = forwardRef(function StepVariant({ product }, ref) {

  const [existing, setExisting] = useState([]);
  const [colors, setColors] = useState([]);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const refresh = async () => {
    if (!product?.id) return;
    const r = await listVariants(product.id);
    setExisting(r?.data || r || []);
  };
  useEffect(()=>{ listColors().then(r=>setColors(r?.data || r || [])).catch(()=>setColors([])); }, []);

  async function handleAddColor() {
    const name = (window.prompt('New colour name?') || '').trim();
    if (!name) return null;
    const hex = (window.prompt('Hex (optional, e.g. #FF0000)') || '').trim() || null;
    try {
      const res = await createColor({ name, hex });
      const created = res?.data || res;
      // refresh colors list
      const fresh = await listColors().catch(() => null);
      if (fresh) setColors(fresh.data || fresh || []);
      return created?.name || name;
    } catch (err) {
      console.error('createColor failed', err);
      alert('Failed to add colour');
      return null;
    }
  }

  useEffect(() => {
    refresh().catch(console.error);
  }, [product?.id]);

  const onAdd  = () => setEditing(emptyEdit());
  const onEdit = (v) => {
    const d = v?.dimensions || {};
    setEditing({
      id: v.id,
      colour: v.colour || '',
      description: v.description || '',
      image_key: '',
      image_url: v.image_url || v.image_key || '',
      len: d.length ?? '',
      wid: d.width ?? '',
      hei: d.height ?? '',
    });
  };

  const dimsFrom = (e) => {
    const n = (x) => (x === '' ? null : Number(x));
    const L = n(e.len), W = n(e.wid), H = n(e.hei);
    const out = {};
    if (Number.isFinite(L)) out.length = L;
    if (Number.isFinite(W)) out.width  = W;
    if (Number.isFinite(H)) out.height = H;
    return Object.keys(out).length ? out : null;
  };

  const doSave = async () => {
    if (!editing) return;
    setBusy(true); setNote('');
    try {
      if (editing.id) {
        const payload = {
          colour: editing.colour.trim(),
          description: editing.description?.trim() || null,
          dimensions: dimsFrom(editing),
        };
        if (editing.image_key) payload.image_key = editing.image_key;
        await updateVariant(editing.id, payload);
      } else {
        await createVariant({
          product_id: product.id,
          colour: editing.colour.trim(),
          description: editing.description?.trim() || null,
          dimensions: dimsFrom(editing),
          image_key: editing.image_key,
        });
      }
      setEditing(null);      // auto close after save
      await refresh();
      setNote('Variant saved.');
    } finally {
      setBusy(false);
      setTimeout(()=>setNote(''), 1600);
    }
  };

  const onDelete = async (v) => {
    if (!window.confirm('Delete this variant permanently?')) return;
    try {
      await deleteVariant(v.id);
      await refresh();
    } catch (e) {
      setNote('Failed to delete'); setTimeout(()=>setNote(''),1600);
    }
  };

  useImperativeHandle(ref, () => ({
    async submit() {
      if (editing && editing.colour?.trim() && (editing.id || editing.image_key)) await doSave();
      return true;
    }
  }));

  const hasExisting = existing.length > 0;

  return (
    <section className="prod-scope">
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="um-title">Variants</div>

        {hasExisting && (
          <div className="cards">
            {existing.map(v => <VariantCard key={v.id} v={v} onEdit={onEdit} onDelete={onDelete} />)}
          </div>
        )}

        <div style={{ marginTop: hasExisting ? 20 : 8 }}>
          {editing ? (
            <Editor colors={colors} onAddColor={handleAddColor} value={editing} onChange={setEditing} onCancel={()=>setEditing(null)} onSave={doSave} busy={busy} />
          ) : (
            <div style={{ display:'flex', justifyContent:'flex-end' }}>
              <button className="btn add" onClick={onAdd} type="button">+ Add variant</button>
            </div>
          )}
        </div>

        {note && <div  className="um-msg" style={{ marginTop:12 }}>{note}</div>}
      </div>

      {/* Local CSS so grid/cards look like your mock */}
      <style>{`
        .cards{ display:grid; grid-template-columns:repeat(auto-fill, minmax(260px, 1fr)); gap:18px; }
        .card{ border:1px solid #e7edf6; border-radius:18px; background:#fbfdff; padding:14px; transition:box-shadow .15s ease, transform .15s ease; }
        .card:hover{ box-shadow: var(--um-shadow); transform: translateY(-2px); }
        .card-img{ width:100%; height:240px; border:1px solid var(--um-border); border-radius:14px;
                   overflow:hidden; background:#f3f4f6; }
        .card-img img{ width:100%; height:100%; object-fit:cover; display:block; }
        .card-ph{ width:100%; height:100%; background:#eef2f7; }
        .card-body{ padding-top:10px; text-align:center; }
        .title{ font-weight:800; }
        .meta{ color:#6b7280; font-size:14px; margin-top:4px; }
        .chips{ display:flex; gap:8px; flex-wrap:wrap; justify-content:center; margin-top:8px; }
        .status{ padding:4px 10px; border-radius:9999px; font-size:12px; border:1px solid var(--um-border); }
        .status.on{ background:#e7f8ef; color:#065f46; border-color:#b7e7cd; }
        .status.off{ background:#f4f5f7; color:#6b7280; }

        .panel{ border:1px solid var(--um-border); border-radius:18px; background:#fff;
                box-shadow: var(--um-shadow); padding:18px; }
        .panel-grid{ display:grid; grid-template-columns:260px 1fr; gap:18px; align-items:start; }
        .panel-form{ display:flex; flex-direction:column; gap:12px; }
        .dims{ display:flex; gap:10px; }
        .um-input.dim{ width:90px; text-align:center; }

        .uploader{ position:relative; width:240px; height:240px; border:2px dashed #e5e7eb;
                   border-radius:14px; background:#f9fafb; overflow:hidden; }
        .u-img{ width:100%; height:100%; object-fit:cover; display:block; }
        .u-empty{ height:100%; display:grid; place-items:center; color:#9aa6b2; gap:8px; font-weight:600; }
        .u-empty .plus{ width:28px; height:28px; line-height:28px; text-align:center;
                        border:2px solid #cbd5e1; border-radius:8px; font-size:20px; }
        .u-click{ position:absolute; inset:0; }

        .actions{ display:flex; gap:12px; justify-content:flex-end; }
        .actions.mid{ justify-content:center; }
        .btn{ padding:10px 14px; border:1px solid var(--um-border); border-radius:12px; font-weight:700; }
        .btn.primary{ color:#fff; background:#111827; border-color:#111827; }
        .btn.add{ background:#2563eb; color:#fff; border-color:#2563eb; }
        .btn.warn{ background:#f59e0b; color:#fff; border-color:#f59e0b; }
        .btn.danger{ background:#ef4444; color:#fff; border-color:#ef4444; }
        .btn.success{ background:#10b981; color:#fff; border-color:#10b981; }

        .panel-form .um-input-row{ display:flex; gap:10px; align-items:center; }
        .panel-form select.um-input.color{ flex:0 0 220px; width:auto; }
        .btn.sm{ padding:8px 10px; font-size:13px; }
      `}</style>
    </section>
  );
});

export default StepVariant;