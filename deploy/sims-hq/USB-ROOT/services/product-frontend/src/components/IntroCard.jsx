// src/components/IntroCard.jsx
import { useEffect } from 'react';

const INTRO_IMG = (() => {
  const proto = window.location.protocol;
  const host  = window.location.hostname;
  // NOTE: change to .jpg if your object is intropage.jpg
  return `${proto}//${host}:40001/product/media/public/assets/product/intro/intropage.png`;
})();

export default function IntroCard({ onStart }) {
  useEffect(() => { window.scrollTo(0, 0); }, []);

  return (
    <section className="prod-scope bg-white">
      {/* min-h makes the section tall; grid place-items-center centers it vertically */}
      <div className="max-w-6xl mx-auto min-h-[80vh] grid place-items-center px-6">
        <div className="grid w-full grid-cols-1 lg:grid-cols-2 items-center gap-12">
          <div>
            <h1 className="text-[44px] md:text-[64px] leading-[1.05] font-extrabold text-slate-950">
              Product Register
            </h1>
            <p className="mt-4 text-lg md:text-xl font-semibold text-slate-550">
              Product identity <span className="mx-1">→</span> Variant <span className="mx-1">→</span> UOM <span className="mx-1">→</span> Pricebook <span className="mx-1">→</span> Add
            </p>
            <button
              onClick={() => onStart?.()}
              className="group mt-8 inline-flex items-center gap-3 rounded-xl bg-black px-7 py-4 text-white font-extrabold tracking-wide shadow-lg hover:shadow-xl focus:outline-none"
            >
              <span className="text-base md:text-lg">GET STARTED</span>
              <svg viewBox="0 0 20 20" className="h-4 w-4 text-red-500 transition-transform duration-150 group-hover:translate-x-1" aria-hidden="true" fill="currentColor">
                <path d="M12.293 3.293a1 1 0 0 1 1.414 0l4.999 5a1 1 0 0 1 0 1.414l-5 5a1 1 0 1 1-1.414-1.414L15.586 11H2a1 1 0 1 1 0-2h13.586l-3.293-3.293a1 1 0 0 1 0-1.414Z"/>
              </svg>
            </button>
          </div>

          <div className="flex justify-center lg:justify-end">
            <img
              src={INTRO_IMG}
              alt="Barcode scanner illustration"
              className="w-[560px] max-w-full h-auto select-none pointer-events-none bg-white"
              loading="eager"
              decoding="async"
              draggable={false}
            />
          </div>
        </div>
      </div>
    </section>
  );
}