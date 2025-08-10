const base = import.meta.env.VITE_API_BASE || "http://localhost:3500";

export const postReceiveStock = async (payload) => {
  const res = await fetch(`${base}/api/receive-stock`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed");
  return res.json();
};
