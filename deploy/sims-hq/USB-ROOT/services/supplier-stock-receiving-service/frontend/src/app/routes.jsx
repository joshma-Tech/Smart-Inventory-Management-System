import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import NavBar from "../components/NavBar";
import ToastHost from "../components/ToastHost";
import ReceivePage from "../features/receiving/ReceivePage";
import ListPage from "../features/receiving/ListPage";
import DetailsPage from "../features/receiving/DetailsPage";

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-zinc-900 text-zinc-100">
        <NavBar />
        <div className="mx-auto max-w-6xl p-6">
          <Routes>
            <Route path="/" element={<Navigate to="/receiving/new" replace />} />
            <Route path="/receiving/new" element={<ReceivePage />} />
            <Route path="/receiving/list" element={<ListPage />} />
            <Route path="/receiving/:id" element={<DetailsPage />} />
          </Routes>
        </div>
      </div>
      <ToastHost />
    </BrowserRouter>
  );
}
