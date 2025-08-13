import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Dashboard from './pages/user-dashboard';
import Designation from './pages/designation';
import Permissions from './pages/permissions'; // 👈 make sure filename is correct here (no 's')

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/designation" element={<Designation />} />
        <Route path="/permissions" element={<Permissions />} />
      </Routes>
    </Router>
  );
}