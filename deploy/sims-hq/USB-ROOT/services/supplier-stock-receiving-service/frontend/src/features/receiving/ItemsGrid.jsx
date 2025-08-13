export default function ItemsGrid({ form, fields, append, remove }) {
  return (
    <div className="rounded-xl border p-3">
      <div className="grid grid-cols-12 gap-2 text-sm opacity-70 mb-2">
        <div className="col-span-5">Product</div>
        <div className="col-span-3">Batch</div>
        <div className="col-span-2">Expiry</div>
        <div className="col-span-1 text-right">Qty</div>
        <div className="col-span-1"></div>
      </div>

      {fields.map((f, i) => (
        <div key={f.id} className="grid grid-cols-12 gap-2 mb-2">
          <input className="col-span-5 rounded-lg border bg-transparent p-2"
                 placeholder="PRD001"
                 {...form.register(`products.${i}.productId`)} />
          <input className="col-span-3 rounded-lg border bg-transparent p-2"
                 placeholder="B1"
                 {...form.register(`products.${i}.batchNo`)} />
          <input type="date" className="col-span-2 rounded-lg border bg-transparent p-2"
                 {...form.register(`products.${i}.expiryDate`)} />
          <input type="number" className="col-span-1 rounded-lg border bg-transparent p-2 text-right"
                 {...form.register(`products.${i}.quantity`, { valueAsNumber: true })} />
          <button type="button" className="col-span-1 rounded-lg border px-2" onClick={() => remove(i)}>✕</button>
        </div>
      ))}

      <button type="button"
              className="mt-2 rounded-lg border px-3 py-2"
              onClick={() => append({ productId: "", batchNo: "", expiryDate: "", quantity: 1 })}>
        + Add row
      </button>
    </div>
  );
}
