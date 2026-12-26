import Link from "next/link";
import { DemoBadge } from "@/components/ui/badge";
import type { RepairService } from "@/lib/catalog/queries";
import { formatINR } from "@/lib/format";
import { ServiceIcon } from "@/components/repairs/service-icon";

/** Precise price-list layout (not a card grid): name, one-liner, starting price. */
export function ServicePriceList({
  services,
  prices,
}: {
  services: RepairService[];
  prices: Map<string, { min: number; isDemo: boolean }>;
}) {
  return (
    <ul className="border-t border-graphite-700">
      {services.map((s, i) => {
        const p = prices.get(s.id);
        return (
          <li key={s.id} data-reveal style={{ "--i": i } as React.CSSProperties}>
            <Link
              href={`/services/${s.slug}`}
              className="group relative grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 border-b border-graphite-800 py-5 transition-colors active:bg-graphite-950"
            >
              {/* Hover rail: an electric line draws along the row's base. */}
              <span aria-hidden className="absolute inset-x-0 -bottom-px h-px origin-left scale-x-0 bg-gradient-to-r from-electric-500 to-transparent transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:scale-x-100" />
              <ServiceIcon name={s.icon} size="sm" className="row-span-2 self-start" />
              <span className="type-wide text-lg font-medium text-white transition-colors group-hover:text-electric-300">{s.name}</span>
              <span className="tabular text-right text-sm text-titanium-300">
                {p ? (
                  <span className="inline-flex items-center gap-2">
                    {p.isDemo && <DemoBadge />}
                    <span>
                      from <span className="text-base text-white">{formatINR(p.min)}</span>
                    </span>
                  </span>
                ) : (
                  <span className="text-titanium-500">Quote after inspection</span>
                )}
              </span>
              <span className="col-span-2 col-start-2 text-sm leading-relaxed text-titanium-400 sm:col-span-1">{s.short_description}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
