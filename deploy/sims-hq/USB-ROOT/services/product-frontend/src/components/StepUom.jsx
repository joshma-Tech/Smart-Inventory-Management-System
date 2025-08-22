// src/components/StepUom.jsx
export default function StepUom({ product, onNext }) {
  return (
    <section className="prod-scope">
      <div className="max-w-5xl mx-auto px-4 py-6">
        <div className="um-title">UOM</div>
        <div className="editor">
          <div className="text-sm text-gray-700">
            Define sell UOMs for this product/variants (you can use this page
            or proceed and add price schedules only for UOMs that exist).
          </div>
        </div>
        <div className="actions" style={{ marginTop: 12 }}>
          <button className="btn primary" onClick={() => onNext?.()}>Next: Pricebook</button>
        </div>
      </div>
    </section>
  );
}