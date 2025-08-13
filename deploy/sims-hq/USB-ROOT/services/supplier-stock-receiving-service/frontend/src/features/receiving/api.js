const base = import.meta.env.VITE_API_BASE || "http://localhost:3500";

export async function postReceiveStock(payload) {
  const res = await fetch(`${base}/api/receive-stock`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// List recent receipts (placeholder-friendly)
// If the backend doesn't have GET /api/receipts yet, this will safely return an empty list.
export async function getReceipts({ search = "", from = "", to = "", page = 1, pageSize = 25 } = {}) {
  const qs = new URLSearchParams({ search, from, to, page, pageSize });
  try {
    const res = await fetch(`${base}/api/receipts?${qs.toString()}`);
    if (!res.ok) {
      // If endpoint not implemented yet, don't break the UI
      if (res.status === 404) return { data: [], total: 0 };
      throw new Error(await res.text());
    }
    return res.json();
  } catch (e) {
    // Fallback so the History page still renders
    return { data: [], total: 0 };
  }
}

// Single receipt (optional; safe fallback)
export async function getReceipt(id) {
  try {
    const res = await fetch(`${base}/api/receipts/${id}`);
    if (!res.ok) {
      if (res.status === 404) return null;
      throw new Error(await res.text());
    }
    return res.json();
  } catch (e) {
    return null;
  }
}
