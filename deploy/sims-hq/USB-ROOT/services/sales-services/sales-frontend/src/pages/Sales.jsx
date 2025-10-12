// src/pages/Sales.jsx
import React from 'react';
import { Routes, Route } from 'react-router-dom';
import SalesList from './SalesList.jsx';
import SalesEditor from './SalesEditor.jsx';

// Entry point for all /sales routes
export default function Sales() {
  return (
    <Routes>
      {/* List page */}
      <Route index element={<SalesList />} />

      {/* Create new Sale */}
      <Route path="new" element={<SalesEditor mode="create" />} />

      {/* Edit existing Sale */}
      <Route path=":id" element={<SalesEditor mode="edit" />} />
    </Routes>
  );
}