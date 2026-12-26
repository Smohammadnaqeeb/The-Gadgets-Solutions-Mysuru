import type { Metadata } from "next";
import Link from "next/link";
import { CopyReference } from "@/components/booking/copy-reference";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Booking confirmed", robots: { index: false } };

type Props = { searchParams: Promise<{ ref?: string }> };

export default async function BookingConfirmedPage({ searchParams }: Props) {
  const { ref } = await searchParams;
  const reference = ref && /^[A-Z0-9-]{6,32}$/.test(ref) ? ref : null;

  return (
    <div className="container-page max-w-2xl py-20">
      {/* Animated confirmation mark (pure CSS: draws without JavaScript). */}
      <svg viewBox="0 0 64 64" className="size-16" aria-hidden>
        <circle cx="32" cy="32" r="30" className="check-ring origin-center fill-success/10 stroke-success [transform-box:fill-box]" strokeWidth="2" />
        <g className="check-draw">
          <path d="M20 33 l8 8 l16 -18" fill="none" stroke="var(--color-success)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
      <h1 className="rise-in type-machined mt-6 text-h1 text-white" style={{ "--i": 1 } as React.CSSProperties}>Booking received</h1>
      {reference ? (
        <>
          <div className="rise-in mt-8 rounded-2xl border border-graphite-800 bg-graphite-950 p-6" style={{ "--i": 2 } as React.CSSProperties}>
            <p className="text-titanium-400">Your booking reference</p>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              <p className="type-wide tabular select-all text-3xl font-semibold tracking-wide text-white sm:text-4xl">{reference}</p>
              <CopyReference reference={reference} />
            </div>
          </div>
          <p className="rise-in mt-6 leading-relaxed text-titanium-300" style={{ "--i": 3 } as React.CSSProperties}>
            Keep this reference. With it and your mobile number you can track your repair at any time. The shop will confirm
            your time slot. If you gave an email address and the shop has email delivery set up, a copy of this confirmation is sent there.
          </p>
        </>
      ) : (
        <p className="mt-6 text-titanium-300">Your booking was saved.</p>
      )}
      <h2 className="mt-10 font-semibold text-white">What happens next</h2>
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-titanium-300">
        <li>The shop reviews your booking and confirms the time.</li>
        <li>Bring your phone (or wait for pickup, if arranged). A technician inspects it.</li>
        <li>You receive a quotation and approve it before any paid work.</li>
      </ol>
      <div className="mt-10 flex flex-wrap gap-3">
        <Button asChild>
          <Link href={reference ? `/track?ref=${reference}` : "/track"}>Track this repair</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </div>
  );
}
