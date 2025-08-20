export default function PageHeader({ title, right }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h1 className="text-xl font-semibold">{title}</h1>
      <div>{right}</div>
    </div>
  );
}