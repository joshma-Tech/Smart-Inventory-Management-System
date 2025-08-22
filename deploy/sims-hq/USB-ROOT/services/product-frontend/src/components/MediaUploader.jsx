import { useState } from 'react';
import { uploadImage, mediaURL } from '../api';

export default function MediaUploader({ onUploaded }) {
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function onChoose(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    setBusy(true);
    try {
      const res = await uploadImage(file); // { ok, key, url }
      setPreview(mediaURL(res.key));
      onUploaded?.(res); // parent can store res.key
    } catch (e2) {
      setErr(e2.message || 'Upload failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <input type="file" accept="image/*" onChange={onChoose} disabled={busy} />
      {busy && <div className="text-sm text-gray-500">Uploading…</div>}
      {err && <div className="text-sm text-red-600">{err}</div>}
      {preview && (
        <img
          src={preview}
          alt="preview"
          className="h-28 w-28 object-cover rounded border"
        />
      )}
    </div>
  );
}