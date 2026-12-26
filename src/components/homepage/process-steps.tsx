import { SectionHeading } from "@/components/ui/misc";

/** A true sequence, so numbered markers are appropriate here. */
const STEPS = [
  { title: "Book or walk in", body: "Choose your phone and the problem, pick a time, and get a booking reference." },
  { title: "Inspection", body: "A technician examines the phone and confirms the fault. Nothing is repaired yet." },
  { title: "Quotation and approval", body: "You receive the final price and repair options. Work starts only after you approve." },
  { title: "Repair and quality check", body: "The repair is carried out, then the phone is tested before it is marked ready." },
  { title: "Pickup with warranty", body: "Collect your phone. Your warranty is recorded against your repair reference." },
];

export function ProcessSteps() {
  return (
    <section aria-labelledby="process-title" className="border-y border-graphite-800 bg-graphite-950 py-24">
      <div className="container-page">
        <div data-reveal>
          <SectionHeading id="process-title" title="How a repair works" />
        </div>
        <ol className="mt-14 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map((s, i) => (
            <li key={s.title} data-reveal style={{ "--i": i } as React.CSSProperties} className="group relative border-t border-graphite-700 pt-6">
              {/* Progress rail lights up on hover. */}
              <span aria-hidden className="absolute inset-x-0 -top-px h-px origin-left scale-x-0 bg-electric-500 transition-transform duration-500 group-hover:scale-x-100" />
              <span className="parallax-slow type-machined tabular block text-4xl text-graphite-600 transition-colors duration-300 group-hover:text-electric-400" aria-hidden>
                {i + 1}
              </span>
              <h3 className="mt-4 font-semibold text-white">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-titanium-400">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
