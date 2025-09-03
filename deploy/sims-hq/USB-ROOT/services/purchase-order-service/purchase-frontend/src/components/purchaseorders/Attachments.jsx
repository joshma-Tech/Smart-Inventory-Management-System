import { useState } from 'react';
import { addAttachment, deleteAttachment } from './poApi';

export default function Attachments({ po, onChanged }) {
  const [url, setUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const add = async (e) => {
    e.preventDefault?.();
    if (!url) return;
    await addAttachment(po.id, { url, file_name: fileName || undefined });
    setUrl(''); setFileName('');
    onChanged();
  };

  return (
    <div className="space-y-2">
      <div className="font-semibold">Attachments</div>
      <div className="space-y-2">
        {(po.attachments || []).map(a => (
          <div key={a.id} className="flex items-center justify-between border rounded p-2">
            <div className="truncate">
              <div className="font-medium">{a.file_name || a.url}</div>
              <a className="text-blue-600 underline" href={a.url} target="_blank" rel="noreferrer">{a.url}</a>
            </div>
            <button className="px-2 py-1 border rounded"
              onClick={async ()=>{ await deleteAttachment(po.id, a.id); onChanged(); }}>
              Delete
            </button>
          </div>
        ))}
        {!po.attachments?.length && <div className="text-gray-500">No attachments.</div>}
      </div>

      <form onSubmit={add} className="grid gap-2 md:grid-cols-3 border rounded p-3">
        <input className="border rounded px-2 py-1 md:col-span-2" placeholder="File URL *"
          value={url} onChange={(e)=>setUrl(e.target.value)} required />
        <input className="border rounded px-2 py-1" placeholder="File name (optional)"
          value={fileName} onChange={(e)=>setFileName(e.target.value)} />
        <div className="md:col-span-3">
          <button className="px-3 py-1 rounded bg-blue-600 text-white">Add attachment</button>
        </div>
      </form>
    </div>
  );
}