import { useQuery } from "@tanstack/react-query";
import { getReceipts } from "./api";
import { Link } from "react-router-dom";

export default function ListPage() {
  const { data, isLoading, error } = useQuery({ queryKey: ["receipts"], queryFn: () => getReceipts({ page:1, pageSize:50 }) });

  if (isLoading) return <div>Loading…</div>;
  if (error) return <div className="text-red-400">{String(error.message || error)}</div>;

  return (
    <div className="space-y-3">
      <h2 className="text-xl font-semibold">Recent Receipts</h2>
      <div className="rounded-xl border border-white/10 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-white/5">
            <tr>
              <Th>Date</Th><Th>PO</Th><Th>Supplier</Th><Th>Product</Th><Th>Batch</Th><Th>Expiry</Th><Th className="text-right">Qty</Th><Th></Th>
            </tr>
          </thead>
          <tbody>
            {data?.data?.map((r) => (
              <tr key={r.id} className="border-t border-white/5">
                <Td>{r.received_date?.slice(0,10)}</Td>
                <Td>{r.purchase_order_id}</Td>
                <Td>{r.supplier_id}</Td>
                <Td>{r.product_id}</Td>
                <Td>{r.batch_no}</Td>
                <Td>{r.expiry_date?.slice(0, 10)}</Td>
                <Td className="text-right">{r.quantity}</Td>
                <Td><Link className="text-blue-400 hover:underline" to={`/receiving/${r.id}`}>View</Link></Td>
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
