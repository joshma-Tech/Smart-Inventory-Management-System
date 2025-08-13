import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getReceipt } from "./api";

export default function DetailsPage() {
  const { id } = useParams();
  const { data, isLoading, error } = useQuery({ queryKey: ["receipt", id], queryFn: () => getReceipt(id) });

  if (isLoading) return <div>Loading…</div>;
  if (error) return <div className="text-red-400">{String(error.message || error)}</div>;

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Receipt #{id}</h2>
      <div className="rounded-xl border border-white/10 p-4">
        <div>PO: {data.purchaseOrderId}</div>
        <div>Supplier: {data.supplierId}</div>
        <div>Received by: {data.receivedBy}</div>
        <div>Date: {data.receivedDate?.slice(0,10)}</div>
      </div>
      <div className="rounded-xl border border-white/10 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-white/5"><tr><Th>Product</Th><Th>Batch</Th><Th>Expiry</Th><Th className="text-right">Qty</Th></tr></thead>
          <tbody>
            {data.lines?.map((l, i) => (
              <tr key={i} className="border-t border-white/5">
                <Td>{l.productId}</Td><Td>{l.batchNo}</Td><Td>{l.expiryDate}</Td><Td className="text-right">{l.quantity}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
const Th = (p) => <th className="px-3 py-2 text-left">{p.children}</th>;
const Td = (p) => <td className="px-3 py-2">{p.children}</td>;
