import { useMemo, useState } from "react";
import { money, dateOnly, dateTime, badgeClass } from "../lib/format";

export default function POTable({ rows, onView, onEdit }) {
  const [q, setQ] = useState("");
  const [sortBy, setSortBy] = useState({ key: "createdAt", dir: "desc" });

  const filtered = useMemo(() => {
    const k = q.trim().toLowerCase();
    const r = k
      ? rows.filter((x) =>
          [x.id, x.supplierName, x.contact, x.status, x.submittedBy].some((v) =>
            String(v).toLowerCase().includes(k)
          )
        )
      : rows.slice();

    r.sort((a, b) => {
      const { key, dir } = sortBy;
      const av = a[key],
        bv = b[key];
      let cmp = 0;
      if (typeof av === "number" && typeof bv === "number") cmp = av - bv;
      else
        cmp = String(av).localeCompare(String(bv), undefined, {
          numeric: true,
        });
      return dir === "asc" ? cmp : -cmp;
    });
    return r;
  }, [rows, q, sortBy]);

  const toggleSort = (key) =>
    setSortBy((s) =>
      s.key === key
        ? { key, dir: s.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" }
    );

  const Th = ({ label, k }) => (
    <th
      onClick={() => toggleSort(k)}
      style={{ cursor: "pointer", whiteSpace: "nowrap" }}
    >
      {label} {sortBy.key === k ? (sortBy.dir === "asc" ? "▲" : "▼") : ""}
    </th>
  );

  return (
    <div>
      <div
        style={{
          display: "flex",
          gap: 8,
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search PO #, supplier, status..."
          style={{
            padding: 8,
            flex: 1,
            border: "1px solid #ddd",
            borderRadius: 8,
          }}
        />
        <button
          onClick={() => onEdit?.()}
          style={{ padding: "8px 12px", borderRadius: 8 }}
        >
          + New Purchase Order
        </button>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table
          cellPadding="8"
          style={{ width: "100%", borderCollapse: "collapse" }}
        >
          <thead style={{ background: "#fafafa" }}>
            <tr>
              <Th label="PO #" k="id" />
              <Th label="Supplier" k="supplierName" />
              <Th label="Contact" k="contact" />
              <Th label="Status" k="status" />
              <Th label="Total" k="total" />
              <Th label="Currency" k="currency" />
              <Th label="Created" k="createdAt" />
              <Th label="Expected" k="expectedDate" />
              <Th label="Submitted By" k="submittedBy" />
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ textAlign: "center", padding: 24 }}>
                  No purchase orders
                </td>
              </tr>
            ) : (
              filtered.map((po) => (
                <tr key={po.id} style={{ borderTop: "1px solid #eee" }}>
                  <td>{po.id}</td>
                  <td>{po.supplierName}</td>
                  <td>
                    <a href={`mailto:${po.contact}`}>{po.contact}</a>
                  </td>
                  <td>
                    <span style={badgeClass(po.status)}>{po.status}</span>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    {money(po.total, po.currency)}
                  </td>
                  <td>{po.currency}</td>
                  <td title={dateTime(po.createdAt)}>
                    {dateOnly(po.createdAt)}
                  </td>
                  <td>{dateOnly(po.expectedDate)}</td>
                  <td>{po.submittedBy}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <button
                      onClick={() => onView?.(po)}
                      style={{ marginRight: 6 }}
                    >
                      View
                    </button>
                    <button onClick={() => onEdit?.(po)}>Edit</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
