// registercomponents/UomChips.jsx
export default function UomChips({ uoms = [], variantId = null, value = '', onChange }) {
  const set = new Set(
    uoms
      .filter(u => u.variant_id == null || u.variant_id === variantId)
      .map(u => u.sell_uom)
  );
  const list = Array.from(set.values()).sort();

  const Chip = ({ u }) => (
    <button
      type="button"
      className={[
        "px-3 py-1.5 rounded-full border text-sm",
        value === u ? "bg-black text-white border-black" : "bg-white"
      ].join(" ")}
      onClick={() => onChange?.(u)}
    >
      {u}
    </button>
  );

  return (
    <div className="prod-scope space-y-2">
      <div className="flex flex-wrap gap-2">
        {list.map(u => <Chip key={u} u={u} />)}
      </div>
      {list.length === 0 && (
        <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1 inline-block">
          No sell UOMs yet — define them in UOMs first.
        </div>
      )}
    </div>
  );
}