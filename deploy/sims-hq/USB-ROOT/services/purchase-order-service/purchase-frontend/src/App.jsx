// src/App.jsx  (DEV ONLY)
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import PurchaseOrdersPage from './pages/PurchaseOrders.jsx';
import './styles/purchase.css';
import './index.css';

export default function App() {
  return (
    <BrowserRouter>
      <div className="p-wrap">
        <div className="p-card" style={{display:'flex',gap:12,alignItems:'center',justifyContent:'space-between'}}>
          <div>
            <h1 className="p-h1">Purchase MF — Dev Preview</h1>
            <div className="p-sub">Standalone test; the global shell loads the page via Module Federation.</div>
          </div>
          <Link className="p-btn p-btn--primary" to="/orders">Open Purchase Orders →</Link>
        </div>

        <Routes>
          <Route index element={<Navigate to="/orders" replace />} />
          <Route path="/orders/*" element={<PurchaseOrdersPage />} />
          <Route path="*" element={<div className="p-card">Not found</div>} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}