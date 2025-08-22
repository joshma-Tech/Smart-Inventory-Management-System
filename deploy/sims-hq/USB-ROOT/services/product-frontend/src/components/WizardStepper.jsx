// src/components/WizardStepper.jsx
export default function WizardStepper({ steps = [], idx = 0 }) {
  return (
    <div className="prod-scope my-4">
      <ol className="flex items-center gap-4">
        {steps.map((s, i) => {
          const done = i < idx;
          const current = i === idx;
          return (
            <li key={s.key} className="flex items-center gap-2">
              <div
                className={[
                  "w-8 h-8 rounded-full grid place-items-center border",
                  done ? "bg-green-500 text-white border-green-500"
                    : current ? "bg-black text-white border-black"
                    : "bg-white text-gray-600 border-gray-300"
                ].join(" ")}
                title={s.label}
              >
                {i + 1}
              </div>
              <div className={["text-sm", current ? "font-semibold" : "text-gray-600"].join(" ")}>
                {s.label}
              </div>
              {i !== steps.length - 1 && (
                <div className="w-10 h-px bg-gray-300 mx-2" aria-hidden />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}