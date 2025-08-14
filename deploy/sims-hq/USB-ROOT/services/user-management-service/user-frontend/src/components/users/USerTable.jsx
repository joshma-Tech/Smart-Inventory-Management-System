export default function UserTable({ users = [], onEdit, onDelete }) {
  return (
    <div className="overflow-auto bg-white border rounded-xl">
      <table className="min-w-full text-sm">
        <thead className="bg-gray-50 text-left">
          <tr>
            <th className="px-3 py-2">ID</th>
            <th className="px-3 py-2">Name</th>
            <th className="px-3 py-2">Username</th>
            <th className="px-3 py-2">Designation</th>
            <th className="px-3 py-2 w-32">Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.length === 0 && (
            <tr><td colSpan={5} className="px-3 py-6 text-center text-gray-500">No users</td></tr>
          )}
          {users.map(u => (
            <tr key={u.id} className="border-t">
              <td className="px-3 py-2">{u.id}</td>
              <td className="px-3 py-2">{u.firstName} {u.lastName}</td>
              <td className="px-3 py-2">{u.username}</td>
              <td className="px-3 py-2">{u.designationId ?? '-'}</td>
              <td className="px-3 py-2">
                <div className="flex gap-2">
                  <button className="px-2 py-1 border rounded" onClick={() => onEdit?.(u)}>Edit</button>
                  <button className="px-2 py-1 border rounded text-red-600" onClick={() => onDelete?.(u.id)}>Del</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}