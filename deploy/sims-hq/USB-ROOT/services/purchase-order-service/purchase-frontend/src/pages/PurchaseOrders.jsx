// src/pages/purchaseOrders.jsx
import { Routes, Route, Navigate } from 'react-router-dom';
import PoList from '../components/purchaseorders/PoList.jsx';
import PoDetail from '../components/purchaseorders/PoDetail.jsx';
import '../styles/purchase.css';

export default function PurchaseOrdersPage() {
  return (
    <div className="p-wrap">
      <h1 className="p-h1">Purchase Orders</h1>
      <div className="p-sub">Create, edit, and track POs.</div>

      <Routes>
        <Route index element={<PoList />} />
        <Route path=":id" element={<PoDetail />} />
        <Route path="*" element={<Navigate to="." replace />} />
      </Routes>
    </div>
  );
}