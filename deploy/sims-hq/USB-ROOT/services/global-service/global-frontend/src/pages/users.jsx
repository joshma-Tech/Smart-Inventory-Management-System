import { lazy, Suspense } from 'react';
const UsersRemote = lazy(() => import('user_app/UsersPage'));

export default function Users() {
  return (
    <Suspense fallback={<div className="p-4">Loading users…</div>}>
      <UsersRemote />
    </Suspense>
  );
}