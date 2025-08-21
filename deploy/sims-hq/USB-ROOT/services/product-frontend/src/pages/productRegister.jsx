import { useState } from 'react';
import PageHeader from '../components/PageHeader';
import MediaUploader from '../components/MediaUploader';
import { createProduct, createVariant } from '../api';

export default function ProductRegisterPage() {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [colour, setColour] = useState('');
  const [imgKey, setImgKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true); setMsg('');
    try {
      const prod = await createProduct({ name, code }); // sample payload (connectivity)
      const product_id = prod?.data?.id || prod?.id;

      if (product_id && colour && imgKey) {
        await createVariant({
          product_id,
          colour,
          image_url: imgKey, // sample; in real flow prefer image_key on backend
        });
      }
      setMsg('Saved!');
      setName(''); setCode(''); setColour(''); setImgKey('');
    } catch (e2) {
      setMsg(e2.message || 'Failed to save');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="prod-scope p-4">
      <PageHeader title="Register Product" />
      {/* explicit one-column layout (no auto grid) */}
      <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 max-w-2xl">
        <label className="grid grid-cols-1 gap-1">
          <span className="text-sm">Name</span>
          <input className="border rounded px-2 py-1" value={name} onChange={e=>setName(e.target.value)} required />
        </label>

        <label className="grid grid-cols-1 gap-1">
          <span className="text-sm">Code / SKU</span>
          <input className="border rounded px-2 py-1" value={code} onChange={e=>setCode(e.target.value)} />
        </label>

        {/* variant section also forced to one column */}
        <div className="border rounded p-3 grid grid-cols-1 gap-3">
          <div className="font-medium text-sm">First Variant (optional)</div>
          <label className="grid grid-cols-1 gap-1">
            <span className="text-sm">Colour</span>
            <input className="border rounded px-2 py-1" value={colour} onChange={e=>setColour(e.target.value)} />
          </label>
          <MediaUploader onUploaded={(r) => setImgKey(r.key)} />
          {imgKey && <div className="text-xs text-gray-500">Stored key: {imgKey}</div>}
        </div>

        <button disabled={busy} className="bg-black text-white rounded px-3 py-2 disabled:opacity-50">
          {busy ? 'Saving…' : 'Save'}
        </button>
        {msg && <div className="text-sm">{msg}</div>}
      </form>
    </div>
  );
}