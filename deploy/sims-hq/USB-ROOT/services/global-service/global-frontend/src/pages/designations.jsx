import { lazy, Suspense } from 'react';
const DesignationsRemote = lazy(() => import('user_app/DesignationsPage'));

export default function Designations() {
  return (
    <Suspense fallback={<div className="p-4">Loading designations…</div>}>
      <DesignationsRemote />
    </Suspense>
  );
}