import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { receiveSchema, defaultValues } from "./schema";
import { postReceiveStock } from "./api";
import ItemsGrid from "./ItemsGrid";

export default function ReceivePage() {
  const form = useForm({ resolver: zodResolver(receiveSchema), defaultValues });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "products" });

  const onSubmit = async (values) => {
    try {
      const res = await postReceiveStock(values);
      toast.success(`Stock received (${res.saved} line${res.saved>1?"s":""})`);
      form.reset(defaultValues);
    } catch (e) {
      toast.error(e.message || "Failed to receive stock");
    }
  };

  return (
    <div className="mx-auto max-w-6xl p-6 space-y-6">
      <h1 className="text-2xl font-semibold">Supplier Stock Receiving</h1>

      <form onSubmit={form.handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left meta */}
        <div className="md:col-span-1 space-y-3">
          {/* simple fields bound with form.register(...) */}
          <Field label="PO" {...form.register("purchaseOrderId")} />
          <Field label="Supplier" {...form.register("supplierId")} />
          <Field label="Receiving Date" type="date" {...form.register("receivingDate")} />
          <Field label="Received by" {...form.register("receivedBy")} />
        </div>

        {/* Items grid */}
        <div className="md:col-span-2">
          <ItemsGrid form={form} fields={fields} append={append} remove={remove} />
        </div>

        {/* Notes + submit */}
        <div className="md:col-span-3 space-y-3">
          <textarea className="w-full rounded-lg border bg-transparent p-3" placeholder="Notes" {...form.register("notes")} />
          <div className="flex items-center justify-between">
            <button className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20">Reset</button>
            <button className="px-4 py-2 rounded-lg bg-green-600 text-white">Submit</button>
          </div>
        </div>
      </form>
    </div>
  );
}

function Field({ label, ...rest }) {
  return (
    <label className="block">
      <span className="text-sm opacity-80">{label}</span>
      <input className="mt-1 w-full rounded-lg border bg-transparent p-2" {...rest} />
    </label>
  );
}
