import { NavLink } from 'react-router-dom';
import LogoutButton from './logoutbutton.jsx';

function Item({ item, collapsed }) {
  const content = (
    <NavLink
      to={item.route || '#'}
      className={({ isActive }) =>
        `block rounded px-3 py-2 text-sm hover:bg-gray-100 ${
          isActive ? 'bg-gray-100 font-medium' : ''
        }`
      }
      end
    >
      {item.icon ? <span className="mr-2">{/* icon slot */}</span> : null}
      {!collapsed && item.label}
    </NavLink>
  );

  if (item.children?.length) {
    return (
      <div className="mb-2">
        {!collapsed && (
          <div className="px-3 py-2 text-xs font-semibold uppercase text-gray-500">
            {item.label}
          </div>
        )}
        <div className="space-y-1">
          {item.children.map((c) => (
            <Item key={c.route || c.label} item={c} collapsed={collapsed} />
          ))}
        </div>
      </div>
    );
  }

  return <div className="mb-1">{content}</div>;
}

export default function Sidebar({ menu = [], collapsed }) {
  return (
    <aside
      className={`h-full border-r bg-white transition-all duration-200 flex flex-col ${
        collapsed ? 'w-[60px]' : 'w-64'
      }`}
    >
      <div className="p-2 flex-1 overflow-y-auto">
        {menu.length === 0 ? (
          <div className="px-3 py-2 text-sm text-gray-500">No menu</div>
        ) : (
          menu.map(it => <Item key={it.label} item={it} collapsed={collapsed} />)
        )}
      </div>

      {/* Fixed footer with logout */}
      <div className="border-t p-2">
        <LogoutButton />
      </div>
    </aside>
  );
}