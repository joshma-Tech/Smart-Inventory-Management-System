// src/pages/company.jsx
import { lazy, Suspense } from 'react';

const CompanyPage = lazy(() => import('settings/CompanyPage'));

export default function Company() {
  return (
    <Suspense fallback={<div className="p-4">Loading company profile…</div>}>
      <CompanyPage />
    </Suspense>
  );
}