// src/pages/PurchaseOrders.jsx
import React from 'react';
import { Routes, Route, useParams } from 'react-router-dom';
import PurchaseOrdersList from './PurchaseOrdersList.jsx';
import PoEditor from './PoEditor.jsx';

// Page wrapper — entry point for all /purchase/orders routes
export default function PurchaseOrders() {
  return (
    <Routes>
      {/* List page: dashboard view */}
      <Route index element={<PurchaseOrdersList />} />

      {/* Create GST Purchase Order */}
      <Route path="new/gst" element={<PoEditor mode="create" regime="GST" />} />

      {/* Create Local Purchase Order */}
      <Route path="new/local" element={<PoEditor mode="create" regime="NON_GST" />} />

      {/* Edit existing Purchase Order */}
      <Route path=":id" element={<PoEditor mode="edit" />} />
    </Routes>
  );
}