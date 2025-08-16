import { lazy, Suspense } from 'react';
const PermissionsRemote = lazy(() => import('user_app/PermissionsPage'));

export default function Permissions() {
  return (
    <Suspense fallback={<div className="p-4">Loading permissions…</div>}>
      <PermissionsRemote />
    </Suspense>
  );
}