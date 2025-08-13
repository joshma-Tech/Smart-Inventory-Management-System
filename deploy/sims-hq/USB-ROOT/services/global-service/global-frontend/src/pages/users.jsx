import { lazy, Suspense } from 'react';

const UsersRemote = lazy(() => import('user_app/UsersPage')); // <- match expose key

export default function Users() {
  return (
    <Suspense fallback={<div>Loading…</div>}>
      <UsersRemote />
    </Suspense>
  );
}