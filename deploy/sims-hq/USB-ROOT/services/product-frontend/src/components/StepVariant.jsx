// src/components/StepVariant.jsx
import { useEffect, useState } from 'react';
import MediaUploader from './MediaUploader.jsx';
import { createVariant, getProduct } from '../api';

function VariantDraft({ idx, value, onChange, onRemove, onSave, busy }) {
  const [err, setErr] = useState('');

  const set = (patch) => onChange({ ...value, ...patch });

  async function trySave() {
    setErr('');
    const { colour, image_key, description, dimensions } = value;
    if (!colour?.trim()) return setErr('Colour is required');
    if (!image_key) return setErr('Image is required');

    // validate JSON if provided
    let dims = null;
    if (dimensions && String(dimensions).trim() !== '') {
      try { dims = typeof dimensions === 'string' ? JSON.parse(dimensions) : dimensions; }
      catch { return setErr('Dimensions must be valid JSON'); }
    }

    await onSave({
      colour: colour.trim(),
      description: description?.trim() || null,
      dimensions: dims,
      image_key,
    });
  }

  return (
    <div className="editor" style={{ marginTop: 12 }}>
      <div className="grid gap-3" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <label className="field">
          <span className="label">Variant colour *</span>
          <input className="input" value={value.colour || ''} onChange={e => set({ colour: e.target.value })} />
        </label>
        <label className="field">
          <span className="label">Image *</span>
          <MediaUploader onUploaded={(r) => set({ image_key: r.key })} />
          {value.image_key && <div className="text-xs text-gray-500">key: {value.image_key}</div>}
        </label>
      </div>

      <div className="grid gap-3" style={{ gridTemplateColumns: '1fr 1fr', marginTop: 8 }}>
        <label className="field">
          <span className="label">Description (optional)</span>
          <textarea className="input" rows={3} value={value.description || ''} onChange={e => set({ description: e.target.value })} />
        </label>
        <label className="field">
          <span className="label">Dimensions (JSON, optional)</span>
          <textarea className="input" rows={3} placeholder='{"length":10,"width":5,"height":3}'
            value={value.dimensions ?? ''} onChange={e => set({ dimensions: e.target.value })} />
        </label>
      </div>

      {err && <div className="pill danger" style={{ marginTop: 8 }}>{err}</div>}

      <div className="actions">
        <button type="button" className="btn" onClick={onRemove} disabled={busy}>Remove</button>
        <button type="button" className="btn primary" onClick={trySave} disabled={busy}>Save variant</button>
      </div>
    </div>
  );
}

export default function StepVariant({ product, onNext }) {
  const [existing, setExisting] = useState([]);
  const [drafts, setDrafts] = useState([{ id: 1 }]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const refresh = async () => {
    if (!product?.id) return;
    const r = await getProduct(product.id);
    setExisting(r?.data?.variants || r?.variants || []);
  };

  useEffect(() => { refresh().catch(console.error); }, [product?.id]);

  const updDraft = (id, patch) =>
    setDrafts(ds => ds.map(d => (d.id === id ? { ...d, ...patch } : d)));

  const addDraft = () =>
    setDrafts(ds => [...ds, { id: (ds.at(-1)?.id || 0) + 1 }]);

  const removeDraft = (id) =>
    setDrafts(ds => (ds.length > 1 ? ds.filter(d => d.id !== id) : ds));

  async function saveOne(d) {
    setBusy(true); setNote('');
    try {
      await createVariant({
        product_id: product.id,
        colour: d.colour,
        description: d.description ?? null,
        dimensions: d.dimensions ?? null,
        image_key: d.image_key,        // server builds gateway URL
      });
      await refresh();
      setDrafts((ds) => ds.filter(x => x !== d)); // drop saved draft
      setNote('Variant saved.');
    } catch (e) {
      const msg = String(e?.message || 'Failed');
      setNote(/409|already exists/i.test(msg) ? 'Variant colour already exists for this product' : msg);
    } finally {
      setBusy(false);
      setTimeout(() => setNote(''), 1800);
    }
  }

  return (
    <section className="prod-scope">
      <div className="max-w-5xl mx-auto px-4 py-6">
        <div className="um-title">Variants</div>

        {/* Existing variants */}
        {existing.length > 0 && (
          <div className="um-grid um-grid-square" style={{ marginTop: 8 }}>
            {existing.map(v => (
              <div key={v.id} className="um-card um-card-vertical">
                <div className="um-avatar um-avatar-ring" style={{ background:'#f8fafc' }}>
                  {v.colour?.slice(0,2)?.toUpperCase() || 'V'}
                </div>
                <div className="um-card-text">
                  <div className="name">{v.colour}</div>
                  <div className="meta">Variant ID #{v.id}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Draft editors */}
        {drafts.map(d => (
          <VariantDraft
            key={d.id}
            idx={d.id}
            value={d}
            onChange={(patch) => updDraft(d.id, patch)}
            onRemove={() => removeDraft(d.id)}
            onSave={(payload) => saveOne({ ...d, ...payload })}
            busy={busy}
          />
        ))}

        <div className="actions" style={{ marginTop: 12 }}>
          <button type="button" className="btn" onClick={addDraft} disabled={busy}>+ Add variant</button>
          <button type="button" className="btn primary" onClick={() => onNext?.()} disabled={busy}>
            Next: UOM
          </button>
        </div>

        {note && <div className="pill ok" style={{ marginTop: 10 }}>{note}</div>}
      </div>
    </section>
  );
}