import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import './index.css';
import SuppliersPage from './pages/suppliers.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route index element={<Navigate to="/suppliers" replace />} />
        <Route path="/suppliers" element={<SuppliersPage />} />
        <Route path="*" element={<div className="p-6">Not found</div>} />
      </Routes>
    </BrowserRouter>
  );
}