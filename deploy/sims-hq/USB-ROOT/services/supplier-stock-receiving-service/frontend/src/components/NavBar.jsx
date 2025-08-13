import { NavLink } from "react-router-dom";

const link = ({ isActive }) =>
  `px-3 py-2 rounded-lg ${isActive ? "bg-white/10" : "hover:bg-white/10"}`;

export default function NavBar() {
  return (
    <header className="border-b border-white/10 bg-zinc-950/60 backdrop-blur">
      <div className="mx-auto max-w-6xl p-4 flex items-center gap-4">
        <div className="font-semibold">Supplier Stock Receiving</div>
        <nav className="flex gap-2">
          <NavLink to="/receiving/new" className={link}>Receive</NavLink>
          <NavLink to="/receiving/list" className={link}>History</NavLink>
        </nav>
      </div>
    </header>
  );
}
