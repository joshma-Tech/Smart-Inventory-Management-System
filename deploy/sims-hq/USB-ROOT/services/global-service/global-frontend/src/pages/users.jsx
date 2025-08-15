import { lazy, Suspense } from 'react';

const UsersRemote = lazy(() => import('user_app/UsersPage'));

function getJwtFromCookie() {
  const cookie = document.cookie
    .split('; ')
    .find(c => c.startsWith('jwt='));
  return cookie ? cookie.split('=')[1] : null;
}

export default function Users() {
  const token = getJwtFromCookie();

  return (
    <Suspense fallback={<div className="p-4">Loading users…</div>}>
      <UsersRemote token={token} />
    </Suspense>
  );
}