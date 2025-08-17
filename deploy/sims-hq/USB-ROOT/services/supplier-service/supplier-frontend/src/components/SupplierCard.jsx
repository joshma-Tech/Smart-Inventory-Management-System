// SupplierCard.jsx — simple card, no delete icon
import '../styles/supplier.css';

function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '•';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export default function SupplierCard({ s, onClick }) {
  const site = s.website ? s.website.replace(/^https?:\/\//i, '') : '';
  return (
    <div
      className="um-card um-card-vertical"
      role="button"
      tabIndex={0}
      onClick={() => onClick?.(s)}
      onKeyDown={(e) => { if (e.key === 'Enter') onClick?.(s); }}
      title="View / edit"
    >
      <div className="um-avatar um-avatar-ring">{initials(s.company_name)}</div>

      <div className="um-card-text">
        <div className="name">{s.company_name}</div>
        <div className="meta" style={{ textTransform: 'lowercase' }}>{s.status || 'active'}</div>
      </div>

      {site && (
        <a
          href={s.website.startsWith('http') ? s.website : `https://${s.website}`}
          className="chip"
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
        >
          {site}
        </a>
      )}
    </div>
  );
}