// src/components/logoutbutton.jsx
const proto = window.location.protocol;
const host  = window.location.hostname;

const API       = `${proto}//${host}:40001`;
const LOGIN_URL = `${proto}//${host}:5173`;

export default function LogoutButton() {
  const onLogout = async () => {
    try {
      await fetch(`${API}/login/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch (_) {}
    window.location.assign(LOGIN_URL);
  };

  return (
    <button
      onClick={onLogout}
      className="w-full mt-2 px-3 py-2 text-left rounded hover:bg-gray-800"
    >
      Logout
    </button>
  );
}