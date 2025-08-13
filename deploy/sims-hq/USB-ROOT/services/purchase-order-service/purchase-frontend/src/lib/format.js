export const money = (n, c = "NZD") =>
    new Intl.NumberFormat(undefined, { style: "currency", currency: c }).format(n);
  
  export const dateTime = (iso) =>
    new Date(iso).toLocaleString();
  
  export const dateOnly = (isoOrDate) =>
    new Date(isoOrDate).toLocaleDateString();
  
  export const badgeClass = (status) => {
    const base = { padding: "2px 8px", borderRadius: 12, fontSize: 12 };
    const map = {
      Pending: { background: "#fffbe6", border: "1px solid #ffe58f" },
      Approved: { background: "#f6ffed", border: "1px solid #b7eb8f" },
      Rejected: { background: "#fff2f0", border: "1px solid #ffccc7" },
      Received: { background: "#e6f7ff", border: "1px solid #91d5ff" },
    };
    return { ...base, ...(map[status] || { background: "#f0f0f0", border: "1px solid #d9d9d9" }) };
  };
  