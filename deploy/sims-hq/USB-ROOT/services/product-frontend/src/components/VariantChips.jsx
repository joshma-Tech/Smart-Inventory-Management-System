export default function VariantChips({ variants=[], value=null, onChange }) {
  const Chip = ({ id, label }) => (
    <button
      className={[
        "px-3 py-1.5 rounded-full border text-sm",
        (value===id ? "bg-black text-white border-black" : "bg-white")
      ].join(' ')}
      onClick={()=>onChange?.(id)}
      type="button"
    >{label}</button>
  );
  return (
    <div className="flex flex-wrap gap-2">
      <Chip id={null} label="All variants" />
      {variants.map(v => <Chip key={v.id} id={v.id} label={v.colour} />)}
    </div>
  );
}