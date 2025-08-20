import { Link, Route, Routes, BrowserRouter } from 'react-router-dom';
import ProductCataloguePage from './pages/productCatalogue.jsx';
import ProductRegisterPage from './pages/productRegister.jsx';
import HsnGstPage from './pages/hsnGst.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <nav className="p-3 border-b flex gap-4 text-sm">
        <Link to="/">Catalogue</Link>
        <Link to="/register">Register</Link>
        <Link to="/hsn">HSN/GST</Link>
      </nav>
      <Routes>
        <Route path="/" element={<ProductCataloguePage />} />
        <Route path="/register" element={<ProductRegisterPage />} />
        <Route path="/hsn" element={<HsnGstPage />} />
      </Routes>
    </BrowserRouter>
  );
}