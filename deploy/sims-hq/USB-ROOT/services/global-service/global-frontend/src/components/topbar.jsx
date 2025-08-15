export default function Topbar({ title, onToggleSidebar }) {
  return (
    <header className="h-14 border-b bg-white/70 backdrop-blur sticky top-0 z-20 flex items-center px-4">
      <button
        onClick={onToggleSidebar}
        className="mr-3 rounded-lg border px-3 py-1 text-sm hover:bg-gray-50"
      >
        ☰
      </button>
      <h1 className="text-lg font-semibold">{title || 'App'}</h1>
    </header>
  );
}