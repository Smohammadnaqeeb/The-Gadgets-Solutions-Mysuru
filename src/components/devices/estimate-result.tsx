import Link from "next/link";
import { CheckCircle2, Clock, ShieldCheck, PackageCheck, PackageX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DemoBadge } from "@/components/ui/badge";
import type { EstimateOption, EstimateResult } from "@/lib/pricing/estimate";
import { formatDuration, formatPriceRange, formatWarranty } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Renders an estimate honestly: price only if configured, otherwise "contact us". */
export function EstimateResultPanel({
  result,
  selectedOptionId,
  onSelectOption,
  bookHref,
  disclaimer,
  deviceLabel,
  serviceName,
}: {
  result: EstimateResult;
  selectedOptionId: string | null | undefined;
  onSelectOption: (id: string | null) => void;
  bookHref: string;
  disclaimer: string;
  deviceLabel: string;
  serviceName: string;
}) {
  if (result.kind === "not_offered") {
    return (
      <div className="rounded-xl border border-graphite-700 bg-graphite-950 p-7">
        <p className="font-medium text-white">Not currently offered for this model</p>
        <p className="mt-2 text-sm text-titanium-400">{result.note ?? "This repair isn't available for this phone right now."}</p>
        <Button asChild variant="outline" className="mt-6">
          <Link href="/contact">Ask the shop</Link>
        </Button>
      </div>
    );
  }

  if (result.kind === "quote_required") {
    return (
      <div className="rounded-xl border border-graphite-700 bg-graphite-950 p-7">
        <p className="text-sm text-titanium-500">
          {serviceName} for {deviceLabel}
        </p>
        <p className="type-wide mt-2 text-2xl font-semibold text-white">Contact us for a quotation</p>
        <p className="mt-3 text-sm leading-relaxed text-titanium-400">
          {result.requiresInspection
            ? "This repair can only be priced after a technician inspects the phone."
            : "A price hasn't been set for this model yet."}{" "}
          Book an inspection and you&apos;ll receive a quotation before any paid work.
        </p>
        <Button asChild className="mt-6" size="lg">
          <Link href={bookHref}>Book an inspection</Link>
        </Button>
      </div>
    );
  }

  const chosen: EstimateOption =
    result.options.find((o) => o.optionId === selectedOptionId) ?? result.options[0];

  return (
    <div className="rounded-xl border border-graphite-700 bg-graphite-950 p-7">
      <p className="text-sm text-titanium-500">
        {serviceName} for {deviceLabel}
      </p>

      {result.options.length > 1 && (
        <fieldset className="mt-5">
          <legend className="mb-2 text-sm font-medium text-titanium-200">Part option</legend>
          <div className="grid gap-2">
            {result.options.map((o) => {
              const active = o.optionId === chosen.optionId;
              return (
                <label
                  key={o.optionId ?? "base"}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-4 rounded-lg border px-4 py-3 transition-colors",
                    active ? "border-electric-500 bg-electric-500/10" : "border-graphite-700 hover:border-graphite-600",
                  )}
                >
                  <span className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="estimate-option"
                      className="accent-[var(--color-electric-500)]"
                      checked={active}
                      onChange={() => onSelectOption(o.optionId)}
                    />
                    <span className="text-white">{o.optionName}</span>
                  </span>
                  <span className="tabular text-sm text-titanium-300">{formatPriceRange(o.pricePaise, o.priceMaxPaise)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="mt-6 flex flex-wrap items-baseline gap-3">
        <p className="type-machined tabular text-5xl text-white" aria-live="polite">
          {formatPriceRange(chosen.pricePaise, chosen.priceMaxPaise)}
        </p>
        {chosen.isDemo && <DemoBadge label="Demo price" />}
      </div>
      <p className="mt-1 text-sm text-titanium-500">Indicative price</p>

      <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
        <div className="flex items-center gap-2 text-titanium-300">
          <Clock aria-hidden className="size-4 text-titanium-500" />
          <dt className="sr-only">Estimated duration</dt>
          <dd>{formatDuration(chosen.durationMinutes) ?? "Time confirmed at check-in"}</dd>
        </div>
        <div className="flex items-center gap-2 text-titanium-300">
          <ShieldCheck aria-hidden className="size-4 text-titanium-500" />
          <dt className="sr-only">Warranty</dt>
          <dd>{formatWarranty(chosen.warrantyDays) ? `${formatWarranty(chosen.warrantyDays)} warranty` : "Warranty on quotation"}</dd>
        </div>
        <div className="flex items-center gap-2 text-titanium-300">
          {chosen.inStock ? <PackageCheck aria-hidden className="size-4 text-success" /> : <PackageX aria-hidden className="size-4 text-warning" />}
          <dt className="sr-only">Availability</dt>
          <dd>{chosen.inStock ? "Part usually in stock" : "Part may need ordering"}</dd>
        </div>
      </dl>

      <p className="mt-6 flex gap-2 border-t border-graphite-800 pt-5 text-sm leading-relaxed text-titanium-400">
        <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-titanium-500" />
        {disclaimer}
      </p>

      <Button asChild size="lg" className="mt-6 w-full sm:w-auto">
        <Link href={`${bookHref}${chosen.optionId ? `&option=${chosen.optionId}` : ""}`}>Book this repair</Link>
      </Button>
    </div>
  );
}
