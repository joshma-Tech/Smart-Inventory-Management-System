// src/pages/productRegister.jsx
import { useMemo, useState } from 'react';
import IntroCard from '../components/IntroCard.jsx';
import WizardStepper from '../components/WizardStepper.jsx';
import StepIdentity from '../components/StepIdentity.jsx';
import StepUom from '../components/StepUom.jsx';
import StepVariant from '../components/StepVariant.jsx';
import PriceEditor from '../components/PriceEditor.jsx';
import '../styles/product.css';

export default function ProductRegisterPage() {
  const [started, setStarted] = useState(false);
  const [product, setProduct] = useState(null);
  const [step, setStep] = useState(0);

  const steps = useMemo(() => ([
    { key: 'identity', label: 'Identity' },
    { key: 'variant',  label: 'Variant' },
    { key: 'uom',      label: 'UOM' },
    { key: 'prices',   label: 'Pricebook' },
  ]), []);

  const next = () => setStep(s => Math.min(s + 1, steps.length - 1));
  const back = () => setStep(s => Math.max(s - 1, 0));

  const canGoNext = () => {
    if (step === 0) return !!product?.id; // must have product after Identity
    return true;
  };

  return (
    <div className="prod-scope p-4">
      {!started ? (
        <IntroCard onStart={() => setStarted(true)} />
      ) : (
        <>
          <WizardStepper steps={steps} idx={step} />

          {step === 0 && (
            <StepIdentity onNext={(p) => { setProduct(p); next(); }} />
          )}

          {step === 1 && (
            <StepVariant product={product} onNext={() => next()} />
          )}

           {step === 2 && (
            <StepUom product={product} onNext={next} />
          )}

          {step === 3 && (
             <PriceEditor product={product} setProduct={setProduct} />
           )}


          <div className="mt-6 flex gap-2">
            <button className="btn" onClick={back} disabled={step === 0}>Back</button>
       {step !== 1 && step !== 2 && (   /* variants & UOM have their own Next buttons */
             <button
                className="btn primary"
                onClick={next}
                disabled={!canGoNext() || step === steps.length - 1}
              >
                Next
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}