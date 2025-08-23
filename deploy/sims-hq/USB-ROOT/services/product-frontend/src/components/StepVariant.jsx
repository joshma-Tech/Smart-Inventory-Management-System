// src/components/StepVariant.jsx
import { useEffect, useImperativeHandle, useState, forwardRef } from 'react';
import MediaUploader from './MediaUploader.jsx';
import { listVariants, createVariant, updateVariant, toggleVariant } from '../api';


/* ──────────────────────────────────────────────────────────────
   Small editor for a single variant draft row
   ────────────────────────────────────────────────────────────── */
function VariantDraft({ value, onChange, onRemove, onSave, busy }) {
  const [err, setErr] = useState('');

  const patch = (p) => onChange({ ...value, ...p });

  async function trySave() {
    setErr('');
    const { colour, image_key, description, dimensions } = value;

    if (!colour?.trim()) return setErr('Colour is required');
    if (!image_key)       return setErr('Image is required');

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
          <input
            className="input"
            value={value.colour || ''}
            onChange={(e) => patch({ colour: e.target.value })}
          />
        </label>
        <label className="field">
          <span className="label">Image *</span>
          <MediaUploader onUploaded={(r) => patch({ image_key: r.key })} />
          {value.image_key && <div className="text-xs text-gray-500">key: {value.image_key}</div>}
        </label>
      </div>

      <div className="grid gap-3" style={{ gridTemplateColumns: '1fr 1fr', marginTop: 8 }}>
        <label className="field">
          <span className="label">Description (optional)</span>
          <textarea
            className="input"
            rows={3}
            value={value.description || ''}
            onChange={(e) => patch({ description: e.target.value })}
          />
        </label>
        <label className="field">
          <span className="label">Dimensions (JSON, optional)</span>
          <textarea
            className="input"
            rows={3}
            placeholder='{"length":10,"width":5,"height":3}'
            value={value.dimensions ?? ''}
            onChange={(e) => patch({ dimensions: e.target.value })}
          />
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

/* ──────────────────────────────────────────────────────────────
   StepVariant (forwardRef)
   - Parent owns navigation; this step exposes submit()
   - Saves any complete drafts (colour + image) on Next
   - Variants are optional; if there are no complete drafts, submit resolves
   ────────────────────────────────────────────────────────────── */
const StepVariant = forwardRef(function StepVariant(
  { product, drafts: draftsProp, onChange },
  ref
) {
  const [existing, setExisting] = useState([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  // Local drafts (controlled by parent if draftsProp is provided)
  const [drafts, setDrafts] = useState(
    Array.isArray(draftsProp) ? (draftsProp.length ? draftsProp : [{ id: 1 }]) : [{ id: 1 }]
  );

  // keep local & parent in sync
  const pushChange = (next) => {
    setDrafts(next);
    onChange?.(next);
  };

  // respond to parent-provided drafts (e.g., hydrate)
  useEffect(() => {
    if (Array.isArray(draftsProp)) {
      // Avoid unnecessary state churn
      const a = JSON.stringify(draftsProp || []);
      const b = JSON.stringify(drafts || []);
      if (a !== b) setDrafts(draftsProp.length ? draftsProp : [{ id: 1 }]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(draftsProp || [])]);

  const nextId = () => (drafts.length ? Math.max(...drafts.map(d => d.id || 0)) + 1 : 1);

  const updDraft = (id, patch) =>
    pushChange(drafts.map(d => (d.id === id ? { ...d, ...patch } : d)));

  const addDraft = () => pushChange([...drafts, { id: nextId() }]);

  const removeDraft = (id) =>
    pushChange(drafts.length > 1 ? drafts.filter(d => d.id !== id) : drafts);

  const refresh = async () => {
    if (!product?.id) return;
   const r = await listVariants(product.id);
   setExisting(r?.data || r || []);
  };
  useEffect(() => { refresh().catch(console.error); }, [product?.id]);

  async function saveOne(d) {
    setBusy(true); setNote('');
    try {
      await createVariant({
        product_id: product.id,
        colour: d.colour,
        description: d.description ?? null,
        dimensions: d.dimensions ?? null,
        image_key: d.image_key, // server builds gateway URL
      });
      await refresh();
      pushChange(drafts.filter(x => x.id !== d.id)); // drop saved draft by id (safer than object ref)
      setNote('Variant saved.');
    } catch (e) {
      const msg = String(e?.message || 'Failed');
      setNote(/409|already exists/i.test(msg) ? 'Variant colour already exists for this product' : msg);
      throw e;
    } finally {
      setBusy(false);
      setTimeout(() => setNote(''), 1800);
    }
  }

  // Expose submit() for the parent "Next" button
  useImperativeHandle(ref, () => ({
    /**
     * Save any complete drafts (colour + image).
     * If none are complete, resolves without saving.
     * Throws if any save fails.
     */
    async submit() {
      if (!product?.id) throw new Error('Product not created yet');

      // decide which drafts look complete
      const toSave = drafts.filter(d => d?.colour?.trim() && d?.image_key);
      if (!toSave.length) return true;

      for (const d of toSave) {
        // prepare dimensions parse (like VariantDraft validation)
        let dims = null;
        if (d.dimensions && String(d.dimensions).trim() !== '') {
          try { dims = typeof d.dimensions === 'string' ? JSON.parse(d.dimensions) : d.dimensions; }
          catch { throw new Error('Dimensions must be valid JSON'); }
        }
        await createVariant({
          product_id: product.id,
          colour: d.colour.trim(),
          description: d.description?.trim() || null,
          dimensions: dims,
          image_key: d.image_key,
        });
      }
      await refresh();
      // clear only the ones we saved; keep incomplete drafts for later
      const remaining = drafts.filter(d => !(d?.colour?.trim() && d?.image_key));
      pushChange(remaining.length ? remaining : [{ id: 1 }]);
      return true;
    },

    /** Optional helpers the parent might use */
    getDrafts: () => drafts
  }));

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
            value={d}
            onChange={(patch) => updDraft(d.id, patch)}
            onRemove={() => removeDraft(d.id)}
            onSave={(payload) => saveOne({ ...d, ...payload })}
            busy={busy}
          />
        ))}

        <div className="actions" style={{ marginTop: 12 }}>
          <button type="button" className="btn" onClick={addDraft} disabled={busy}>+ Add variant</button>
          {/* No Next button here — parent owns navigation */}
        </div>

        {note && <div className="pill ok" style={{ marginTop: 10 }}>{note}</div>}
      </div>
    </section>
  );
});

export default StepVariant;