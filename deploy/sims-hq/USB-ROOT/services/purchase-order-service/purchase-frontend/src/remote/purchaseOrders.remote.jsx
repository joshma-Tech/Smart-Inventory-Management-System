import { BrowserRouter } from 'react-router-dom';
import PurchaseOrdersPage from '../pages/PurchaseOrders.jsx';

export default function Remote() {
  return (
    <BrowserRouter basename="/purchase">
      <PurchaseOrdersPage />
    </BrowserRouter>
  );
}