// src/components/users/UserCard.jsx
export default function UserCard({ user, onClick }) {
  const name = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.username || 'Unnamed';
  const initials =
    (name || '')
      .split(' ')
      .map(s => s[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

  const avatar = user.imageUrl;

  return (
    <button onClick={onClick} className="um-card">
      {avatar ? (
        <img src={avatar} alt="" className="um-avatar object-cover" />
      ) : (
        <div className="um-avatar">{initials || 'U'}</div>
      )}
      <div className="min-w-0">
        <div className="name">{name}</div>
        <div className="meta">
          {user.designationName ||
            (user.designationId ? `Designation #${user.designationId}` : '—')}
        </div>
      </div>
      <span className="ml-auto opacity-0 group-hover:opacity-100 transition">✎</span>
    </button>
  );
}