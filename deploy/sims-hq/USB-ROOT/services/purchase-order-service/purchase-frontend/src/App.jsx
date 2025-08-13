import { useEffect, useState } from "react";
import POTable from "./components/POTable";
import { mockPOs } from "./data/mockPos";

export default function App() {
  const [rows, setRows] = useState([]);

  // ⇣ Use mock now; later replace with fetch to API gateway
  useEffect(() => {
    setRows(mockPOs);
  }, []);

  const handleView = (po) => alert(`View ${po?.id} (TODO modal/page)`);
  const handleEdit = (po) => alert(po ? `Edit ${po.id}` : "Create new PO");

  return (
    <div style={{ padding: 24, maxWidth: 1200, margin: "0 auto" }}>
      <h1 style={{ marginBottom: 8 }}>Purchase Orders</h1>
      <p style={{ marginTop: 0, color: "#666" }}>
        Search, sort, and review purchase orders. Add new ones when ready.
      </p>
      <POTable rows={rows} onView={handleView} onEdit={handleEdit} />
    </div>
  );
}
