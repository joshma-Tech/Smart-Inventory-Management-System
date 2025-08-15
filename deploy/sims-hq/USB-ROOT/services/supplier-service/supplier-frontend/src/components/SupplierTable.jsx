// src/components/SupplierTable.jsx
export default function SupplierTable({ items = [], onEdit, onDelete }) {
  const rows = Array.isArray(items) ? items : [];

  if (rows.length === 0) {
    return <div className="text-sm text-gray-500">No suppliers</div>;
  }

  return (
    <table className="w-full text-left border">
      <thead className="bg-gray-50">
        <tr>
          <th className="p-2 border">Name</th>
          <th className="p-2 border">Email</th>
          <th className="p-2 border">Phone</th>
          <th className="p-2 border">City</th>
          <th className="p-2 border">Country</th>
          <th className="p-2 border">Status</th>
          <th className="p-2 border w-40">Actions</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((s) => (
          <tr key={s.id}>
            <td className="p-2 border">{s.company_name}</td>
            <td className="p-2 border">{s.email}</td>
            <td className="p-2 border">{s.phone || '-'}</td>
            <td className="p-2 border">{s.city || '-'}</td>
            <td className="p-2 border">{s.country || '-'}</td>
            <td className="p-2 border">{s.status}</td>
            <td className="p-2 border">
              <div className="flex gap-2">
                <button className="px-2 py-1 text-sm border rounded" onClick={() => onEdit(s)}>Edit</button>
                <button className="px-2 py-1 text-sm border rounded text-red-600" onClick={() => onDelete(s.id)}>Delete</button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}