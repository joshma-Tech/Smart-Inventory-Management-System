// src/pages/GrnDashboard.jsx
import React from 'react';

export default function GrnDashboard() {
  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Goods Receiving Dashboard</h1>

      <div className="bg-white shadow rounded p-4">
        <div className="text-gray-500 text-sm">This is a placeholder page</div>
        <div className="text-xl font-bold text-green-600">
          ✅ GRN Page Loaded
        </div>
      </div>

      <table className="w-full border-collapse mt-6">
        <thead>
          <tr className="bg-gray-100 text-left">
            <th className="p-2 border">GRN No</th>
            <th className="p-2 border">Supplier</th>
            <th className="p-2 border">Date</th>
            <th className="p-2 border">Status</th>
          </tr>
        </thead>
        <tbody>
          <tr className="hover:bg-gray-50">
            <td className="p-2 border">GRN001</td>
            <td className="p-2 border">Demo Supplier</td>
            <td className="p-2 border">2025-09-16</td>
            <td className="p-2 border">In-Progress</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}