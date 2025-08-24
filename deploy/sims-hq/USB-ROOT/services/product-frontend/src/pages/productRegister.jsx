// src/pages/productRegister.jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import IntroCard from '../components/IntroCard.jsx';
import WizardStepper from '../components/WizardStepper.jsx';
import StepIdentity from '../components/StepIdentity.jsx';
import StepUom from '../components/StepUom.jsx';
import StepVariant from '../components/StepVariant.jsx';
import PriceEditor from '../components/PriceEditor.jsx';
import { loadWizard, saveWizard, clearWizard } from '../utils/wizardStorage.js';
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

  const steps = useMemo(() => ([
    { key: 'identity', label: 'Identity' },
    { key: 'variant',  label: 'Variant' },
    { key: 'uom',      label: 'UOM' },
    { key: 'prices',   label: 'Pricebook' },
  ]), []);

  /* ── hydrate on mount ─────────────────────────────────── */
  useEffect(() => {
    const pid = getPidFromURL();
    const saved = loadWizard(pid);

    if (pid) {
      // Force wizard on when pid is present in URL
      setStarted(true);
      // Step from saved (bounded), else 0
      const nextStep = Number.isFinite(saved?.step) ? Math.min(Math.max(saved.step, 0), steps.length - 1) : 0;
      setStep(nextStep);
      // Prefer saved.product (may carry cached fields), else minimal with id
      setProduct(saved?.product?.id ? saved.product : { id: pid });
      setIdentityDraft(saved?.drafts?.identity || {});
      setVariantDraft(saved?.drafts?.variant || []);
      setUomDrafts(saved?.drafts?.uom || []);
      return;
    }

    // Fallback: global snapshot (pre-create flow)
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── persist on change ────────────────────────────────── */
  useEffect(() => {
    saveWizard(
      {
        started,
        step,
        product,
        drafts: {
          identity: identityDraft,
          variant: variantDraft,
          uom: uomDrafts,
        },
      },
      product?.id || undefined // per-product key once we have an id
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
        if (!created?.id) return; // block
        if (!product?.id) setProduct({ id: created.id });     // don’t reset on revisits
        // push ?pid=<id> so reload/deeplink works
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

    // Guards: Variant/UOM/Prices require a product id.
    if (idx > 0 && !product?.id) {
      // don't attempt submit if Step 1 is incomplete
      if (!canProceedFromIdentity) return; // stay
      // try soft-submit identity if available
      if (identityRef.current?.submit) {
        try {
          const created = await identityRef.current.submit();
          if (created?.id) {
            setProduct(created);
            // push ?pid=<id> so reload/deeplink works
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

  /* ── render ───────────────────────────────────────────── */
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
              drafts={Array.isArray(variantDraft) ? variantDraft : []}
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

          {/* Sticky bottom nav (single owner). */}
          <div className="fixed inset-x-0 bottom-0 z-10 border-t bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/75">
            <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
              <div className="text-sm text-gray-600">
                Step {step + 1} of {steps.length} — {steps[step]?.label}
              </div>
              <div className="flex gap-8">
                <button className="btn" onClick={back} disabled={step === 0}>Back</button>
                <button
                  className="btn primary"
                  onClick={next}
                  disabled={(step === 0 && !canProceedFromIdentity) || step === steps.length - 1}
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