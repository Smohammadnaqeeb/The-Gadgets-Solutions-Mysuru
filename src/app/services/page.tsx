import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { DemoBadge } from "@/components/ui/badge";
import { TiltLink } from "@/components/motion/tilt-link";
import { ServiceIcon } from "@/components/repairs/service-icon";
import { ChevronRight } from "lucide-react";
import { Notice } from "@/components/ui/misc";
import { getBusinessSettings } from "@/lib/business/settings";
import { getBrands, getServicePriceSummary, getServices } from "@/lib/catalog/queries";
import { formatDuration, formatINR } from "@/lib/format";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const { profile } = await getBusinessSettings();
  return {
    title: "Smartphone repair services",
    description: `Screen, battery, charging port, camera, back glass, speaker, water damage and more smartphone repairs in ${profile.city}. Symptoms, process, and indicative prices.`,
    alternates: { canonical: "/services" },
  };
}

export default async function ServicesPage() {
  const [services, prices, brands, settings] = await Promise.all([
    getServices(),
    getServicePriceSummary(),
    getBrands(),
    getBusinessSettings(),
  ]);

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Repairs" }]}
        title="Repairs we handle"
        intro={`Every repair starts with an inspection. Prices below are starting points for the models we have configured; your exact quotation is confirmed after the technician examines your phone.`}
      >
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/estimate">Get a price for your phone</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/booking">Book a repair</Link>
          </Button>
        </div>
      </PageHeader>

      <div className="container-page py-16">
        {!services.ok && (
          <Notice tone="warning" title="Repairs list temporarily unavailable" className="mb-10">
            Please try again shortly, or contact the shop directly.
          </Notice>
        )}

        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {services.data.map((s, i) => {
            const p = prices.data.get(s.id);
            const duration = formatDuration(s.default_duration_minutes);
            return (
              <li key={s.id} data-reveal style={{ "--i": i % 3 } as React.CSSProperties}>
                <TiltLink href={`/services/${s.slug}`} className="flex h-full flex-col rounded-2xl border border-graphite-800 bg-graphite-950 p-6">
                  <div className="flex items-start justify-between gap-4">
                    <ServiceIcon name={s.icon} />
                    <span className="tabular pt-1 text-right text-sm text-titanium-300">
                      {p ? (
                        <span className="inline-flex flex-wrap items-center justify-end gap-2">
                          {p.isDemo && <DemoBadge />} from <span className="text-base font-medium text-white">{formatINR(p.min)}</span>
                        </span>
                      ) : (
                        <span className="text-titanium-500">Quote after inspection</span>
                      )}
                    </span>
                  </div>
                  <h2 className="type-wide mt-5 text-xl font-semibold text-white transition-colors group-hover:text-electric-300">{s.name}</h2>
                  <p className="mt-2 leading-relaxed text-titanium-400">{s.short_description}</p>
                  {s.symptoms.length > 0 && (
                    <ul className="mt-5 flex flex-wrap gap-1.5">
                      {s.symptoms.slice(0, 3).map((sym) => (
                        <li key={sym} className="rounded-full border border-graphite-700 px-2.5 py-0.5 text-xs text-titanium-400">
                          {sym}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-auto flex items-center justify-between gap-3 pt-6 text-sm text-titanium-500">
                    <span>{s.requires_inspection ? "Outcome confirmed after inspection" : duration ? `Typically ${duration}` : "See details"}</span>
                    <ChevronRight aria-hidden className="size-4 text-titanium-500 transition-transform duration-300 group-hover:translate-x-1 group-hover:text-electric-300" />
                  </p>
                </TiltLink>
              </li>
            );
          })}
        </ul>

        <p className="mt-10 max-w-3xl text-sm leading-relaxed text-titanium-500">
          Brands covered: {brands.data.map((b) => b.name).join(", ") || "not yet configured"}. Not every repair is available for every
          model; the price estimator shows what is offered for yours. {settings.pricingDisclaimer}
        </p>
      </div>
    </>
  );
}
