import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import PurchaseOrders from './pages/PurchaseOrders.jsx';
import GoodsReceipts from './pages/GoodsReceipts.jsx';
import PurchaseInvoices from './pages/PurchaseInvoices.jsx';
import SupplierPayments from './pages/SupplierPayments.jsx';
import PurchaseReturns from './pages/PurchaseReturns.jsx';
import DebitNotes from './pages/DebitNotes.jsx';
import Ledgers from './pages/Ledgers.jsx';
import BestSupplier from './pages/BestSupplier.jsx';

export default function PurchaseApp() {
  return (
    <BrowserRouter basename="/purchase">
      <Routes>
        <Route index element={<Navigate to="orders" replace />} />
        <Route path="orders" element={<PurchaseOrders />} />
        <Route path="grn" element={<GoodsReceipts />} />
        <Route path="invoices" element={<PurchaseInvoices />} />
        <Route path="payments" element={<SupplierPayments />} />
        <Route path="returns" element={<PurchaseReturns />} />
        <Route path="debit-notes" element={<DebitNotes />} />
        <Route path="ledgers" element={<Ledgers />} />
        <Route path="best-supplier" element={<BestSupplier />} />
      </Routes>
    </BrowserRouter>
  );
}