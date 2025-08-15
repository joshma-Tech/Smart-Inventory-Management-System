// src/components/users/UserCard.jsx
export default function UserCard({ user, designationName, onClick }) {
  const name = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.username || 'Unnamed';
  const initials = name.split(' ').map(s => s[0]).join('').slice(0, 2).toUpperCase();
  const avatar = user.imageUrl; // optional future field

  return (
    <button onClick={onClick} className="um-card">
      {avatar ? (
        <img src={avatar} alt="" className="um-avatar object-cover" />
      ) : (
        <div className="um-avatar">{initials || 'U'}</div>
      )}
      <div className="min-w-0">
        <div className="name">{name}</div>
        <div className="meta">{designationName || (user.designationId ? `Designation #${user.designationId}` : '—')}</div>
      </div>
    </button>
  );
}