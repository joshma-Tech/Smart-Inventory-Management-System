// src/components/sidebar.jsx
import { NavLink, useLocation } from 'react-router-dom';
import { useEffect, useMemo, useState, useRef} from 'react';
import {
  Search as SearchIcon,
  LayoutDashboard, Users, User, IdCard, Lock,
  Box, Boxes, Truck, ShoppingCart, Receipt, Settings,
  Circle, LogOut as LogOutIcon,
  ChevronLeft, ChevronRight 
} from 'lucide-react';
import {
  useFloating, offset, flip, shift, autoUpdate, FloatingPortal
} from '@floating-ui/react';

/* ------- size tokens (tune here) ------- */
const SIZES = {
  widthExpanded : 'w-72',        // expanded width (18rem)
widthCollapsed: 'w-28',
  iconExpanded  : 34,            // icon when expanded
  iconCollapsed : 40,            // bigger icon on rail
  topText       : 'text-[20px] font-medium',
  subText       : 'text-[18px]',
};

const ICONS = {
  dashboard: LayoutDashboard,
  users: Users,
  user: User,
  'id-badge': IdCard,
  lock: Lock,
  box: Box,
  boxes: Boxes,
  truck: Truck,
  'shopping-cart': ShoppingCart,
  receipt: Receipt,
  settings: Settings,
};
const getIcon = (name) => ICONS[name] ?? Circle;

/* ---- tiny tooltip for collapsed leafs ---- */
function CollapsedTooltip({ label, children }) {
  const [open, setOpen] = useState(false);
  const { refs, floatingStyles } = useFloating({
    open, onOpenChange: setOpen,
    middleware: [offset(8), flip(), shift({ padding: 8 })],
    whileElementsMounted: autoUpdate
  });
  return (
    <>
      <div
        ref={refs.setReference}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
      >
        {children}
      </div>
      {open && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            className="pointer-events-none select-none rounded-md bg-black/90 text-white text-xs px-2 py-1 shadow-xl"
          >
            {label}
          </div>
        </FloatingPortal>
      )}
    </>
  );
}

/* ---- flyout menu for collapsed groups ---- */
function CollapsedGroupFlyout({ label, items, icon: Icon }) {
  const [open, setOpen] = useState(false);
  const { refs, floatingStyles } = useFloating({
    open, onOpenChange: setOpen,
    middleware: [offset({ mainAxis: 10, crossAxis: 4 }), flip(), shift({ padding: 8 })],
    whileElementsMounted: autoUpdate,
    placement: 'right-start',
  });

  return (
    <>
      <button
        ref={refs.setReference}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        title={label}
        className="w-full flex items-center justify-center rounded-lg p-2 text-gray-300 hover:bg-white/10"
      >
        <Icon size={SIZES.iconCollapsed} />
      </button>

      {open && (
        <FloatingPortal>
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            onMouseEnter={() => setOpen(true)}
            onMouseLeave={() => setOpen(false)}
            className="min-w-[220px] rounded-xl bg-[#131B25] text-gray-200 shadow-2xl border border-white/10 p-2"
          >
            <div className="px-2 pb-2 text-sm text-gray-400">{label}</div>
            <div className="space-y-1">
              {items.map((it) => (
                <NavLink
                  key={it.route || it.label}
                  to={it.route || '#'}
                  className={({ isActive }) =>
                    [
                      'block rounded-lg px-3 py-2 text-[14px] hover:bg-white/10',
                      isActive ? 'bg-white/10 text-white' : 'text-gray-300'
                    ].join(' ')
                  }
                >
                  {it.label}
                </NavLink>
              ))}
            </div>
          </div>
        </FloatingPortal>
      )}
    </>
  );
}

/* ---- normal item; nested = subpage (no icon, lighter text) ---- */
function Leaf({ item, collapsed, nested = false }) {
  const Icon = getIcon(item.icon);
  const link = (
    <NavLink
      to={item.route || '#'}
      end
      title={collapsed && !nested ? item.label : undefined}
      className={({ isActive }) =>
        [
          'flex items-center gap-3 rounded-lg transition',
          collapsed ? 'justify-center py-3' : 'px-3 py-2',   // ← bigger vertical space on rail
          nested ? SIZES.subText : SIZES.topText,
          collapsed ? 'text-gray-300' : (nested ? 'text-gray-400' : 'text-gray-200'),
          'hover:bg-white/10',
          isActive ? 'bg-white/10 text-white shadow-inner' : '',
        ].join(' ')
      }
    >
      {!nested && (
        <Icon size={collapsed ? SIZES.iconCollapsed : SIZES.iconExpanded} className={collapsed ? '' : 'shrink-0'} />
      )}
      {!collapsed && <span className="truncate">{item.label}</span>}
    </NavLink>
  );
  return collapsed && !nested ? <CollapsedTooltip label={item.label}>{link}</CollapsedTooltip> : link;
}

function Group({ item, collapsed }) {
  const Icon = getIcon(item.icon);
  const location = useLocation();
  const isActiveGroup = useMemo(
    () => item.children?.some(c => location.pathname.startsWith(c.route || '')),
    [location.pathname, item.children]
  );
  const [open, setOpen] = useState(isActiveGroup);

  // close children when sidebar collapses
  useEffect(() => { if (collapsed) setOpen(false); }, [collapsed]);

  if (collapsed) {
  return (
    <div className={collapsed ? 'mb-3' : 'mb-1'}>   {/* ← more space on rail */}
      <CollapsedGroupFlyout label={item.label} items={item.children || []} icon={Icon} />
    </div>
  );
}

  return (
    <div className="mb-2">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className={[
          'w-full flex items-center justify-between rounded-lg px-3 py-2',
          SIZES.topText,
          'text-gray-300 hover:text-white hover:bg-white/10',
          isActiveGroup ? 'bg-white/5 text-white' : ''
        ].join(' ')}
      >
        <span className="flex items-center gap-3">
          <Icon size={SIZES.iconExpanded} className="shrink-0" />
          <span className="truncate">{item.label}</span>
        </span>
        <span className="text-gray-400">{open ? '▾' : '▸'}</span>
      </button>

      <div
        className={[
          'overflow-hidden transition-[max-height,opacity] duration-200',
          open ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
        ].join(' ')}
      >
        <div className="mt-1 ml-3 pl-3 space-y-1 border-l border-white/10">
          {(item.children || []).map(c => (
            <Leaf key={c.route || c.label} item={c} collapsed={false} nested />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Sidebar({ menu = [], collapsed, onToggle, onLogout, company }) {
  const [q, setQ] = useState('');
  const searchRef = useRef(null);

  const isRail = collapsed;   // closed = rail
  const isWide = !collapsed;  // open   = expanded

  const data = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return menu;
    return menu
      .map(g => {
        if (!g.children?.length) return g.label?.toLowerCase().includes(term) ? g : null;
        const kids = g.children.filter(c => (c.label || '').toLowerCase().includes(term));
        if (g.label?.toLowerCase().includes(term) || kids.length) return { ...g, children: kids };
        return null;
      })
      .filter(Boolean);
  }, [menu, q]);

  // ⌘K / Ctrl+K → focus search (opens sidebar first if collapsed)
  useEffect(() => {
    const onKey = (e) => {
      const isCmdOrCtrlK = (e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey);
      if (!isCmdOrCtrlK) return;
      // Don't steal when typing in a field already
      const t = e.target;
      const isTyping =
        t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
      if (isTyping) return;
      e.preventDefault();
      // open if needed, then focus after the DOM updates
      if (collapsed && typeof onToggle === 'function') onToggle();
      setTimeout(() => {
        searchRef.current?.focus();
        searchRef.current?.select?.();
      }, 0);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [collapsed, onToggle]);




  return (
    <aside
    style={{ willChange: 'width' }}
  className={[
    'h-full transition-all duration-150 flex flex-col bg-[#131B25]',
    isWide ? SIZES.widthExpanded : SIZES.widthCollapsed
  ].join(' ')}
    >
     {/* header: logo always visible; name only when expanded */}
<div
  className={[
    'relative p-2 border-b border-white/10 flex items-center',
    isRail ? 'justify-center' : 'justify-start gap-3'
  ].join(' ')}
>
  {company?.logoUrl ? (
    <img
      src={company.logoUrl}
      alt={company?.name || 'Company'}
      className="h-12 w-12 rounded-lg object-cover bg-white/10"
    />
  ) : (
    <div className="h-8 w-8 rounded-lg bg-white/10" />
  )}

  {!isRail && (
    <div className="leading-tight min-w-0">
      <div className="text-[19px] font-semibold text-white truncate">
        {company?.name || 'Company'}
      </div>
    </div>
  )}

{/* arrow toggle */}
<button
  type="button"
  onClick={onToggle}
  aria-label={collapsed ? 'Open sidebar' : 'Close sidebar'}
  className={[
    'absolute right-2 top-1/2 -translate-y-1/2 rounded-full',
    'p-1 transition-all ring-1',                       // bigger hit area + ring
    collapsed
      ? 'bg-white text-black shadow-lg ring-black/10'  // HIGH contrast when closed
      : 'bg-white/10 hover:bg-white/20 text-white/90 ring-white/20'
  ].join(' ')}
>
  {collapsed
    ? <ChevronRight size={12} strokeWidth={3} />       // thicker chevrons = bolder
    : <ChevronLeft  size={16} strokeWidth={3} />}
</button>
</div>
      {/* search: hidden on rail */}
      <div className="px-2 pt-2">
        {isRail ? null : (
          <div className="relative">
            <SearchIcon size={16} className="absolute left-2.5 top-2.5 text-gray-400" />
            <input
            ref={searchRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search"
              className="w-full rounded-lg bg-white/10 text-gray-200 placeholder-gray-400 outline-none pl-8 pr-2 py-2"
            />
            <kbd className="absolute right-2.5 top-1.5 text-[10px] text-gray-400 border border-white/10 rounded px-1 py-0.5">
              ⌘K
            </kbd>
          </div>
        )}
      </div>

      {/* menu */}
      <div className="p-2 flex-1 overflow-y-auto">
        {data.length === 0 ? (
          <div className="px-3 py-2 text-sm text-gray-500">No results</div>
        ) : (
          data.map(it =>
            it.children?.length ? (
              <Group key={it.label} item={it} collapsed={isRail} />
            ) : (
            <div key={it.label} className={isRail ? 'mb-3' : 'mb-1'}> 
                <Leaf item={it} collapsed={isRail} />
              </div>
            )
          )
        )}
      </div>

      {/* bottom: logout (icon-only on rail) */}
      <div className="p-2 border-t border-white/10">
        <button
          onClick={onLogout}
          className={[
            'w-full flex items-center gap-2 rounded-lg px-3 py-2',
            SIZES.topText,
            'text-gray-200 hover:bg-white/10',
            isRail ? 'justify-center' : ''
          ].join(' ')}
        >
          <LogOutIcon size={isRail ? SIZES.iconCollapsed : SIZES.iconExpanded} className="text-white/80" />
          {!isRail && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}