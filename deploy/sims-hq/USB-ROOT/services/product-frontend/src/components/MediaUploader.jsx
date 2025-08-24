// src/components/MediaUploader.jsx
import { useRef, useState } from 'react';
import { uploadImage, mediaURL } from '../api';

export default function MediaUploader({
  onUploaded,
  bare = false,           // <- new: overlay mode (no visible button/text)
  accept = 'image/*',
  disabled = false,
}) {
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const inputRef = useRef(null);

  async function handleChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    setBusy(true);
    try {
      // your API should return { ok, key, url? }
      const res = await uploadImage(file);
      const url = res.key ? mediaURL(res.key) : res.url;
      if (!bare) setPreview(url);          // parent handles preview in bare mode
      onUploaded?.({ ...res, url });       // callback for parent (we use .key)
    } catch (e2) {
      setErr(e2.message || 'Upload failed');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = ''; // pick same file again
    }
  }

  // Bare = invisible input that fills the parent (your ImageBox is position:relative)
  if (bare) {
    return (
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={disabled || busy}
        onChange={handleChange}
        style={{ position:'absolute', inset:0, opacity:0, cursor:'pointer' }}
        aria-label="Upload image"
      />
    );
  }

  // Normal button mode (used elsewhere if needed)
  return (
    <div className="space-y-2">
      <label className="btn">
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          disabled={disabled || busy}
          onChange={handleChange}
          style={{ display:'none' }}
        />
        {busy ? 'Uploading…' : 'Upload image'}
      </label>

      {err && <div className="text-sm text-red-600">{err}</div>}

      {preview && (
        <img
          src={preview}
          alt="preview"
          className="h-28 w-28 object-cover rounded border"
          onError={(e)=>{ e.currentTarget.style.display='none'; }}
        />
      )}
    </div>
  );
}