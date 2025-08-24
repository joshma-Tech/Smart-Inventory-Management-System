// components/VariantChips.jsx
export default function VariantChips({ variants = [], value = null, onChange }) {
  const Chip = ({ id, label }) => (
    <button
      type="button"
      className={[
        "px-3 py-1.5 rounded-full border text-sm",
        value === id ? "bg-black text-white border-black" : "bg-white"
      ].join(" ")}
      onClick={() => onChange?.(id)}
      style={{ borderRadius: 9999, borderColor: "var(--um-border)" }}
    >
      {label}
    </button>
  );

  return (
    <div className="prod-scope flex flex-wrap gap-2">
      <Chip id={null} label="All variants" />
      {variants.map(v => <Chip key={v.id} id={v.id} label={v.colour} />)}
    </div>
  );
}