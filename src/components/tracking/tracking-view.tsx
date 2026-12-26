import Link from "next/link";
import { Check, Circle, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { REPAIR_STAGES, type TrackingResult } from "@/lib/tracking/types";
import { formatDate, formatDateTime, formatINR, deviceName } from "@/lib/format";
import { cn } from "@/lib/utils";

const PAYMENT_LABEL = { unpaid: "Not paid", partially_paid: "Partly paid", paid: "Paid", refunded: "Refunded" } as const;
const BOOKING_LABEL = {
  pending: "Booking received, awaiting confirmation",
  confirmed: "Booking confirmed",
  converted: "Repair started",
  cancelled: "Booking cancelled",
  no_show: "Missed appointment",
} as const;

export function TrackingView({ result, slotLabel }: { result: TrackingResult; slotLabel?: (id: string) => string }) {
  if (result.kind === "booking") {
    return (
      <section aria-labelledby="track-result" className="rounded-xl border border-graphite-800 bg-graphite-950 p-7">
        <p className="text-sm text-titanium-500">Reference {result.reference}</p>
        <h2 id="track-result" className="type-wide mt-2 text-h3 font-semibold text-white">
          {BOOKING_LABEL[result.booking_status]}
        </h2>
        <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-titanium-500">Phone</dt>
            <dd className="mt-0.5 text-titanium-200">{result.device ? deviceName(result.device) : "—"}</dd>
          </div>
          <div>
            <dt className="text-titanium-500">Repair</dt>
            <dd className="mt-0.5 text-titanium-200">{result.service ?? "Inspection"}</dd>
          </div>
          <div>
            <dt className="text-titanium-500">Preferred time</dt>
            <dd className="mt-0.5 text-titanium-200">
              {formatDate(result.preferred_date)}, {slotLabel?.(result.preferred_slot) ?? result.preferred_slot}
            </dd>
          </div>
          <div>
            <dt className="text-titanium-500">Last update</dt>
            <dd className="mt-0.5 text-titanium-200">{formatDateTime(result.last_updated)}</dd>
          </div>
        </dl>
        <p className="mt-6 text-sm text-titanium-400">Detailed repair progress appears here once the phone is checked in.</p>
      </section>
    );
  }

  const cancelled = result.status === "cancelled";
  const currentIndex = REPAIR_STAGES.findIndex((s) => s.status === result.status);
  const reachedAt = new Map(result.history.map((h) => [h.status, h.at]));
  const current = REPAIR_STAGES[currentIndex];

  return (
    <section aria-labelledby="track-result" className="grid gap-10 lg:grid-cols-[1.2fr_1fr]">
      <div className="rounded-xl border border-graphite-800 bg-graphite-950 p-7">
        <p className="text-sm text-titanium-500">Reference {result.reference}</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {!cancelled && <span className="pulse-ring inline-block size-2.5 rounded-full bg-electric-400" aria-hidden />}
          <h2 id="track-result" className="type-wide text-h3 font-semibold text-white">
            {cancelled ? "Repair cancelled" : current?.label}
          </h2>
        </div>
        {!cancelled && current && <p className="mt-1 text-titanium-400">{current.description}</p>}
        {!cancelled && currentIndex >= 0 && (
          <div className="mt-5">
            <div className="flex justify-between text-xs text-titanium-500">
              <span>
                Stage {currentIndex + 1} of {REPAIR_STAGES.length}
              </span>
              <span>Last update {formatDateTime(result.last_updated)}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-graphite-800" role="progressbar" aria-valuemin={1} aria-valuemax={REPAIR_STAGES.length} aria-valuenow={currentIndex + 1} aria-label="Repair progress">
              <div className="bar-grow h-full rounded-full bg-gradient-to-r from-electric-600 to-electric-400" style={{ width: `${((currentIndex + 1) / REPAIR_STAGES.length) * 100}%` }} />
            </div>
          </div>
        )}
        {cancelled && <p className="mt-2 text-sm text-titanium-500">Last update {formatDateTime(result.last_updated)}</p>}

        <ol className="mt-8 space-y-0" aria-label="Repair progress">
          {REPAIR_STAGES.map((stage, i) => {
            const done = !cancelled && i < currentIndex;
            const active = !cancelled && i === currentIndex;
            const at = reachedAt.get(stage.status);
            return (
              <li key={stage.status} className="rise-in relative grid grid-cols-[1.75rem_1fr] gap-3 pb-5 last:pb-0" style={{ "--i": i } as React.CSSProperties}>
                {i < REPAIR_STAGES.length - 1 && (
                  <span aria-hidden className="absolute left-[0.8rem] top-6 h-[calc(100%-1rem)] w-px bg-graphite-700">
                    {done && <span className="line-fill absolute inset-0 bg-electric-500" style={{ "--i": i } as React.CSSProperties} />}
                  </span>
                )}
                <span
                  className={cn(
                    "relative z-10 flex size-6 items-center justify-center rounded-full border",
                    done && "border-electric-500 bg-electric-500 text-white",
                    active && "pulse-ring border-electric-400 bg-black text-electric-400",
                    !done && !active && "border-graphite-600 bg-black text-graphite-600",
                  )}
                >
                  {done ? <Check className="size-3.5" aria-hidden /> : <Circle className="size-2 fill-current" aria-hidden />}
                </span>
                <div>
                  <p className={cn("text-[0.9375rem]", done || active ? "text-white" : "text-titanium-500")}>
                    {stage.label}
                    <span className="sr-only">{done ? " (completed)" : active ? " (current)" : ""}</span>
                  </p>
                  {at && (done || active) && <p className="text-xs text-titanium-500">{formatDateTime(at)}</p>}
                </div>
              </li>
            );
          })}
        </ol>
        {cancelled && (
          <p className="mt-6 flex items-center gap-2 text-sm text-danger">
            <XCircle className="size-4" aria-hidden /> This repair was cancelled. Contact the shop for details.
          </p>
        )}
      </div>

      <div className="space-y-6">
        <dl className="divide-y divide-graphite-800 rounded-xl border border-graphite-800 px-6">
          <div className="flex justify-between gap-4 py-4 text-sm">
            <dt className="text-titanium-500">Phone</dt>
            <dd className="text-right text-titanium-200">{result.device ? deviceName(result.device) : "—"}</dd>
          </div>
          <div className="flex justify-between gap-4 py-4 text-sm">
            <dt className="text-titanium-500">Repair</dt>
            <dd className="text-right text-titanium-200">{result.service ?? "Inspection"}</dd>
          </div>
          <div className="flex justify-between gap-4 py-4 text-sm">
            <dt className="text-titanium-500">Expected completion</dt>
            <dd className="text-right text-titanium-200">{result.expected_completion_date ? formatDate(result.expected_completion_date) : "To be confirmed"}</dd>
          </div>
          <div className="flex justify-between gap-4 py-4 text-sm">
            <dt className="text-titanium-500">Payment</dt>
            <dd className="text-right text-titanium-200">{PAYMENT_LABEL[result.payment_status]}</dd>
          </div>
        </dl>

        {result.diagnosis_summary && (
          <div className="rounded-xl border border-graphite-800 p-6">
            <p className="font-medium text-white">Diagnosis</p>
            <p className="mt-2 text-sm leading-relaxed text-titanium-300">{result.diagnosis_summary}</p>
          </div>
        )}

        {result.quotation && (
          <div className="rounded-xl border border-graphite-800 p-6">
            <div className="flex items-center justify-between gap-3">
              <p className="font-medium text-white">Quotation {result.quotation.number}</p>
              <Badge tone={result.quotation.status === "approved" ? "success" : result.quotation.status === "sent" ? "electric" : "neutral"}>
                {result.quotation.status}
              </Badge>
            </div>
            <ul className="mt-4 space-y-2 text-sm">
              {result.quotation.items.map((it, i) => (
                <li key={i} className="flex justify-between gap-4 text-titanium-300">
                  <span>
                    {it.description}
                    {it.quantity > 1 && ` × ${it.quantity}`}
                  </span>
                  <span className="tabular">{formatINR(it.line_total_paise)}</span>
                </li>
              ))}
            </ul>
            <p className="tabular mt-4 flex justify-between border-t border-graphite-800 pt-3 font-semibold text-white">
              <span>Total</span> <span>{formatINR(result.quotation.total_paise)}</span>
            </p>
            {result.quotation.status === "sent" && (
              <p className="mt-3 text-sm text-titanium-400">
                To approve or ask questions, contact the shop. {result.quotation.valid_until && `Valid until ${formatDate(result.quotation.valid_until)}.`}
              </p>
            )}
          </div>
        )}

        {result.notes.length > 0 && (
          <div className="rounded-xl border border-graphite-800 p-6">
            <p className="font-medium text-white">Updates from the technician</p>
            <ul className="mt-3 space-y-3">
              {result.notes.map((n, i) => (
                <li key={i} className="text-sm">
                  <p className="text-titanium-200">{n.body}</p>
                  <p className="text-xs text-titanium-500">{formatDateTime(n.at)}</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {result.warranty && (
          <div className="rounded-xl border border-graphite-800 p-6">
            <p className="font-medium text-white">Warranty {result.warranty.reference}</p>
            <p className="mt-2 text-sm text-titanium-300">
              {result.warranty.coverage}. Valid {formatDate(result.warranty.start_date)} to {formatDate(result.warranty.end_date)}.
            </p>
            <Link href={`/warranty?ref=${result.warranty.reference}`} className="mt-3 inline-block text-sm text-electric-400 hover:underline">
              View warranty terms
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
