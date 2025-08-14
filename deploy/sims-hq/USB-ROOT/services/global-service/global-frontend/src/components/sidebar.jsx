import { NavLink, useLocation } from 'react-router-dom';
import { useMemo, useState } from 'react';

function Leaf({ item, collapsed }) {
  return (
    <NavLink
      to={item.route || '#'}
      end
      className={({ isActive }) =>
        [
          'block rounded px-3 py-2 text-sm transition',
          collapsed ? 'text-gray-300' : 'text-gray-200',
          'hover:bg-white/10',
          isActive ? 'bg-white/10 font-medium' : ''
        ].join(' ')
      }
    >
      {!collapsed && item.label}
    </NavLink>
  );
}

function Group({ item, collapsed }) {
  const location = useLocation();
  const isActiveGroup = useMemo(
    () => item.children?.some(c => location.pathname.startsWith(c.route || '')),
    [location.pathname, item.children]
  );
  const [open, setOpen] = useState(isActiveGroup);

  return (
    <div className="mb-2">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className={[
          'w-full flex items-center justify-between rounded px-3 py-2 text-xs uppercase tracking-wide',
          'text-gray-400 hover:text-white hover:bg-white/10'
        ].join(' ')}
      >
        <span>{item.label}</span>
        <span className="text-gray-400">{open ? '▾' : '▸'}</span>
      </button>

      <div
        className={[
          'overflow-hidden transition-[max-height,opacity] duration-200',
          open ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
        ].join(' ')}
      >
        <div className="mt-1 space-y-1 pl-2">
          {item.children?.map(c => (
            <Leaf key={c.route || c.label} item={c} collapsed={collapsed} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Sidebar({ menu = [], collapsed }) {
  return (
    <aside
      className={[
        'h-full transition-all duration-200 flex flex-col',
        'bg-gradient-to-b from-black to-[#0d0f12]',
        collapsed ? 'w-[60px]' : 'w-64'
      ].join(' ')}
    >
      {/* Company block */}
      <div className="p-3 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-white/10" />
          {!collapsed && (
            <div className="leading-tight">
              <div className="text-sm text-white">Company</div>
              <div className="text-xs text-gray-400">Signed in</div>
            </div>
          )}
        </div>
      </div>

      {/* Menu */}
      <div className="p-2 flex-1 overflow-y-auto">
        {menu.length === 0 ? (
          <div className="px-3 py-2 text-sm text-gray-500">No menu</div>
        ) : (
          menu.map(it =>
            it.children?.length ? (
              <Group key={it.label} item={it} collapsed={collapsed} />
            ) : (
              <div key={it.label} className="mb-1">
                <Leaf item={it} collapsed={collapsed} />
              </div>
            )
          )
        )}
      </div>

      {/* ⛔️ Logout removed from sidebar (it lives in the Topbar user menu now) */}
    </aside>
  );
}