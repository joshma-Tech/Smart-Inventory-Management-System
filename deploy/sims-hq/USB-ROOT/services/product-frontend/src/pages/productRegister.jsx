// src/pages/productRegister.jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import IntroCard from '../components/IntroCard.jsx';
import WizardStepper from '../components/WizardStepper.jsx';
import StepIdentity from '../components/StepIdentity.jsx';
import StepVariant from '../components/StepVariant.jsx';
import StepUom from '../components/StepUom.jsx';
import PriceEditor from '../components/PriceEditor.jsx';
import StepSupplierLink from '../components/StepSupplierLink.jsx';  // Import Step for Supplier Links
import { loadWizard, saveWizard, clearWizard } from '../utils/wizardStorage.js';
import StepReview from '../components/StepReview.jsx';
import '../styles/product.css';

// Read ?pid= from the URL (number or null)
const getPidFromURL = () => {
  try {
    const u = new URL(window.location.href);
    const p = u.searchParams.get('pid');
    const n = p ? Number(p) : null;
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
};

export default function ProductRegisterPage() {
  // core wizard state
  const [started, setStarted] = useState(false);
  const [step, setStep] = useState(0);
  const [product, setProduct] = useState(null);

  // drafts (lifted to parent so Back/reload keeps them)
  const [identityDraft, setIdentityDraft] = useState({});
  const [variantDraft, setVariantDraft] = useState(null); // reserved for later steps

  // Step 1 validity (computed from StepIdentity draft)
  const canProceedFromIdentity = useMemo(() => {
    const d = identityDraft || {};
    const haveBarcode = d.autoBarcode || ((d.barcode || '').trim().length > 0);
    const validHsn = /^\d{6}$/.test(String(d.hsn_code || ''));
    const haveDept  = Number(d.department_id) > 0 || !!(d.department && d.department.trim());
    const haveCat   = Number(d.category_id)  > 0 || !!(d.category && d.category.trim());
    const haveBrand = Number(d.brand_id)     > 0 || !!(d.brand && d.brand.trim());
    return haveBarcode && (d.producer || '').trim() && validHsn && haveDept && haveCat && haveBrand;
  }, [identityDraft]);

  const [uomDrafts, setUomDrafts] = useState([]);

  // child refs (steps expose submit() via forwardRef)
  const identityRef = useRef(null);
  const variantRef = useRef(null);
  const uomRef = useRef(null);
  const priceRef = useRef(null);
  const supplierRef = useRef(null);  // Ref for StepSupplierLink

  const steps = useMemo(() => ([
    { key: 'identity', label: 'Identity' },
    { key: 'variant',  label: 'Variant' },
    { key: 'uom',      label: 'UOM' },
    { key: 'prices',   label: 'Pricebook' },
    { key: 'supplier', label: 'Supplier Links' },  
    { key: 'review',   label: 'Review & Finish' },
    

  ]), []);

  /* ── hydrate on mount ─────────────────────────────────── */
  useEffect(() => {
    const pid = getPidFromURL();
    const saved = loadWizard(pid);

    if (pid) {
      setStarted(true);
      const nextStep = Number.isFinite(saved?.step) ? Math.min(Math.max(saved.step, 0), steps.length - 1) : 0;
      setStep(nextStep);
      setProduct(saved?.product?.id ? saved.product : { id: pid });
      setIdentityDraft(saved?.drafts?.identity || {});
      setVariantDraft(saved?.drafts?.variant || []);
      setUomDrafts(saved?.drafts?.uom || []);
      return;
    }

    const globalSaved = saved || loadWizard();
    if (globalSaved) {
      const forcedStarted = globalSaved.started || globalSaved.step > 0 || !!globalSaved.product?.id;
      setStarted(forcedStarted);
      setStep(Number.isFinite(globalSaved.step) ? Math.min(Math.max(globalSaved.step, 0), steps.length - 1) : 0);
      setProduct(globalSaved.product || null);
      setIdentityDraft(globalSaved.drafts?.identity || {});
      setVariantDraft(globalSaved.drafts?.variant || []);
      setUomDrafts(globalSaved.drafts?.uom || []);
    }
  }, []);

  /* ── persist on change ────────────────────────────────── */
  useEffect(() => {
    saveWizard(
      { started, step, product, drafts: { identity: identityDraft, variant: variantDraft, uom: uomDrafts } },
      product?.id || undefined
    );
  }, [started, step, product, identityDraft, variantDraft, uomDrafts]);

  /* ── guard steps that require product id ──────────────── */
  useEffect(() => {
    if (!started) return;
    if (step > 0 && !product?.id) setStep(0);
  }, [started, step, product?.id]);

  /* ── navigation helpers ───────────────────────────────── */
  const next = async () => {
    try {
      if (step === 0 && identityRef.current?.submit) {
        const created = await identityRef.current.submit();
        if (!created?.id) return;
        setProduct({ id: created.id });
        try {
          const u = new URL(window.location.href);
          u.searchParams.set('pid', created.id);
          window.history.replaceState({}, '', u);
        } catch {}
      } else if (step === 1 && variantRef.current?.submit) {
        await variantRef.current.submit();
      } else if (step === 2 && uomRef.current?.submit) {
        await uomRef.current.submit();
      } else if (step === 3 && priceRef.current?.submit) {
        await priceRef.current.submit();
      } else if (step === 4 && supplierRef.current?.submit) {  // Step 5 for Supplier Link
        await supplierRef.current.submit();
      }
    } catch {
      return; // block on error
    }
    setStep(s => Math.min(s + 1, steps.length - 1));
  };

  const back = () => setStep(s => Math.max(s - 1, 0));

  const jumpTo = async (idx) => {
    if (idx === step) return;
    if (idx < 0 || idx > steps.length - 1) return;

    if (idx > 0 && !product?.id) {
      if (!canProceedFromIdentity) return;
      if (identityRef.current?.submit) {
        try {
          const created = await identityRef.current.submit();
          if (created?.id) {
            setProduct(created);
            try {
              const u = new URL(window.location.href);
              u.searchParams.set('pid', created.id);
              window.history.replaceState({}, '', u);
            } catch {}
            setStep(idx);
          }
        } catch {
          return; // stay
        }
      }
      return; // stay
    }
    setStep(idx);
  };

    const finish = () => {
    try { clearWizard(product?.id); } catch {}
    try { clearWizard(); } catch {}

    try {
      const u = new URL(window.location.href);
      u.searchParams.delete('pid');
      window.history.replaceState({}, '', u);
    } catch {}

    setIdentityDraft({});
    setVariantDraft(null);
    setUomDrafts([]);
    setProduct(null);
    setStep(0);
    setStarted(false);
    try { window.scrollTo(0, 0); } catch {}
  };


  return (
    <div className="prod-scope">
      {!started ? (
        <div className="p-4">
          <IntroCard onStart={() => setStarted(true)} />
        </div>
      ) : (
        <div className="min-h-[70vh] p-4 pb-28"> {/* bottom padding for sticky footer */}
          <WizardStepper
            steps={steps}
            idx={step}
            onJump={jumpTo}
            canJump={(i) => i === 0 || !!product?.id}
          />

          {step === 0 && (
            <StepIdentity
              ref={identityRef}
              initial={{ ...identityDraft, product_id: product?.id ?? "(auto)" }}
              onChange={setIdentityDraft}
            />
          )}

          {step === 1 && (
            <StepVariant
              ref={variantRef}
              product={product}
              drafts={variantDraft || []}
              onChange={setVariantDraft}
            />
          )}

          {step === 2 && (
            <StepUom
              ref={uomRef}
              product={product}
              drafts={uomDrafts}
              onChange={setUomDrafts}
            />
          )}

          {step === 3 && (
            <PriceEditor
              ref={priceRef}
              product={product}
              setProduct={setProduct}
            />
          )}

          {step === 4 && (
            <StepSupplierLink
              ref={supplierRef}
              product={product}
               onChange={(p) => setProduct(prev => (p ?? prev))}
            />
          )}
            {steps[step]?.key === 'review' && (
            <StepReview
              product={product}
              onJump={jumpTo}
              onDone={finish}
            />
          )}


          <div className="fixed inset-x-0 bottom-0 z-10 border-t bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/75">
            <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
              <div className="text-sm text-gray-600">
                Step {step + 1} of {steps.length} — {steps[step]?.label}
              </div>
              <div className="flex gap-8">
                <button className="btn" onClick={back} disabled={step === 0}>Back</button>
                <button
                  className="btn primary"
                                   onClick={step < steps.length - 1 ? next : finish}
                  disabled={step === 0 && !canProceedFromIdentity}
                >
                  {step < steps.length - 1 ? 'Next' : 'Done'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}