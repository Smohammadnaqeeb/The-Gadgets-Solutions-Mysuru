import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { Notice, SectionHeading } from "@/components/ui/misc";
import { FaqList } from "@/components/repairs/faq-list";
import { FaqJsonLd, ServiceJsonLd } from "@/components/seo/json-ld";
import { getBusinessSettings } from "@/lib/business/settings";
import {
  getAvailability,
  getBrands,
  getCatalogPrices,
  getFaqs,
  getModels,
  getServiceBySlug,
  getServices,
} from "@/lib/catalog/queries";
import { formatDuration, formatINR, formatWarranty } from "@/lib/format";

export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  const services = await getServices();
  return services.data.map((s) => ({ slug: s.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [{ data: service }, { profile }] = await Promise.all([getServiceBySlug(slug), getBusinessSettings()]);
  if (!service) return { title: "Repair not found" };
  return {
    title: `${service.name} in ${profile.city}`,
    description: `${service.short_description} ${service.name} for iPhone, Samsung, OnePlus and more at ${profile.name}, ${profile.city}.`,
    alternates: { canonical: `/services/${service.slug}` },
    openGraph: { title: `${service.name} | ${profile.name}`, description: service.short_description },
  };
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const [serviceRes, brands, models, availability, prices, faqs, settings] = await Promise.all([
    getServiceBySlug(slug),
    getBrands(),
    getModels(),
    getAvailability(),
    getCatalogPrices(),
    getFaqs(),
    getBusinessSettings(),
  ]);
  const service = serviceRes.data;
  if (!service) {
    if (!serviceRes.ok) {
      return (
        <div className="container-page py-24">
          <Notice tone="warning" title="This page is temporarily unavailable">
            We couldn&apos;t load this repair just now. Please try again shortly.
          </Notice>
        </div>
      );
    }
    notFound();
  }

  // Models where this service is offered, grouped by brand.
  const offered = new Set(
    availability.data.filter((a) => a.service_id === service.id && a.is_available).map((a) => a.model_id),
  );
  const byBrand = brands.data
    .map((b) => ({ brand: b, models: models.data.filter((m) => m.brand_id === b.id && offered.has(m.id)) }))
    .filter((g) => g.models.length);

  const servicePrices = prices.data.filter((p) => p.service_id === service.id && p.is_available !== false && p.price_paise !== null);
  const minPrice = servicePrices.length ? Math.min(...servicePrices.map((p) => p.price_paise!)) : null;
  const maxPrice = servicePrices.length ? Math.max(...servicePrices.map((p) => p.price_max_paise ?? p.price_paise!)) : null;
  const pricesDemo = servicePrices.some((p) => p.is_demo);
  const durations = servicePrices.map((p) => p.duration_minutes).filter((d): d is number => !!d);
  const warranties = servicePrices.map((p) => p.warranty_days).filter((d): d is number => d !== null);
  const duration = formatDuration(durations.length ? Math.min(...durations) : service.default_duration_minutes);
  const warrantyRange =
    warranties.length > 0
      ? Math.min(...warranties) === Math.max(...warranties)
        ? formatWarranty(warranties[0])
        : `${formatWarranty(Math.min(...warranties))} to ${formatWarranty(Math.max(...warranties))}`
      : formatWarranty(service.default_warranty_days);
  const options = [...new Map(servicePrices.filter((p) => p.option_id).map((p) => [p.option_id, p])).values()];

  const serviceFaqs = faqs.data.filter((f) => f.service_id === service.id);
  const generalFaqs = faqs.data.filter((f) => !f.service_id && ["pricing", "general", "safety"].includes(f.category)).slice(0, 4);
  const shownFaqs = [...serviceFaqs, ...generalFaqs];

  return (
    <>
      <PageHeader crumbs={[{ href: "/services", label: "Repairs" }, { label: service.name }]} title={service.name} intro={service.description}>
        <div className="flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href={`/booking?service=${service.slug}`}>Book this repair</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href={`/estimate?service=${service.slug}`}>Price for my phone</Link>
          </Button>
        </div>
      </PageHeader>

      {/* Key facts */}
      <section aria-label="Summary" className="border-b border-graphite-800">
        <dl className="container-page grid grid-cols-1 divide-y divide-graphite-800 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="py-7 sm:pr-8">
            <dt className="text-sm text-titanium-500">Indicative price</dt>
            <dd className="tabular mt-2 flex flex-wrap items-center gap-2 text-2xl font-semibold text-white">
              {minPrice !== null ? (
                <>
                  {minPrice === maxPrice ? formatINR(minPrice) : `${formatINR(minPrice)} – ${formatINR(maxPrice)}`}
                  {pricesDemo && <DemoBadge />}
                </>
              ) : (
                <span className="text-lg font-medium text-titanium-300">Contact us for a quotation</span>
              )}
            </dd>
            <p className="mt-1 text-sm text-titanium-500">Depends on model and part grade</p>
          </div>
          <div className="py-7 sm:px-8">
            <dt className="text-sm text-titanium-500">Typical repair time</dt>
            <dd className="mt-2 text-2xl font-semibold text-white">
              {service.requires_inspection ? (
                <span className="text-lg font-medium text-titanium-300">Confirmed after inspection</span>
              ) : duration ? (
                <span className="inline-flex items-center gap-2">
                  {duration} {pricesDemo && <DemoBadge />}
                </span>
              ) : (
                <span className="text-lg font-medium text-titanium-300">Confirmed at check-in</span>
              )}
            </dd>
          </div>
          <div className="py-7 sm:pl-8">
            <dt className="text-sm text-titanium-500">Warranty</dt>
            <dd className="mt-2 text-2xl font-semibold text-white">
              {warrantyRange ? (
                <span className="inline-flex items-center gap-2">
                  {warrantyRange} {pricesDemo && <DemoBadge />}
                </span>
              ) : (
                <span className="text-lg font-medium text-titanium-300">Stated on your quotation</span>
              )}
            </dd>
          </div>
        </dl>
      </section>

      <div className="container-page grid gap-16 py-20 lg:grid-cols-2">
        <section aria-labelledby="symptoms-title">
          <h2 id="symptoms-title" className="type-wide text-h3 font-semibold text-white">
            Common symptoms
          </h2>
          <ul className="mt-6 space-y-3">
            {service.symptoms.map((s) => (
              <li key={s} className="flex gap-3 text-titanium-300">
                <Check aria-hidden className="mt-1 size-4 shrink-0 text-electric-400" />
                {s}
              </li>
            ))}
          </ul>
          {service.warranty_terms && (
            <div className="mt-8 rounded-lg border border-graphite-800 p-5">
              <p className="font-medium text-white">Warranty conditions</p>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-titanium-300">{service.warranty_terms}</p>
            </div>
          )}
          {service.requires_inspection && (
            <Notice className="mt-8" title="Inspection comes first">
              The result of this repair can only be known after the technician has opened and examined the phone. We explain
              the findings and options before any paid work, and never promise an outcome in advance.
            </Notice>
          )}
        </section>

        <section aria-labelledby="procedure-title">
          <h2 id="procedure-title" className="type-wide text-h3 font-semibold text-white">
            How the repair is done
          </h2>
          <ol className="mt-6 space-y-5">
            {service.procedure_steps.map((step, i) => (
              <li key={step} className="grid grid-cols-[2rem_1fr] gap-3">
                <span className="tabular text-sm font-semibold text-titanium-500">{i + 1}</span>
                <span className="text-titanium-300">{step}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {options.length > 0 && (
        <section aria-labelledby="options-title" className="border-t border-graphite-800">
          <div className="container-page py-20">
            <SectionHeading id="options-title" title="Part options" intro="Availability depends on your model and current stock." />
            <ul className="mt-10 grid gap-4 sm:grid-cols-2">
              {options.map((o) => (
                <li key={o.option_id} className="rounded-lg border border-graphite-800 p-6">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium text-white">{o.option_name}</p>
                    {o.part_grade && o.part_grade !== "not_applicable" && <Badge>{o.part_grade.replace("_", " ")}</Badge>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section aria-labelledby="devices-title" className="border-t border-graphite-800 bg-graphite-950">
        <div className="container-page py-20">
          <SectionHeading
            id="devices-title"
            title="Supported phones"
            intro={byBrand.length ? "Models currently configured for this repair. Don't see yours? Ask us; we may still be able to help." : undefined}
          />
          {byBrand.length ? (
            <div className="mt-10 grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
              {byBrand.map(({ brand, models: ms }) => (
                <div key={brand.id}>
                  <h3 className="font-medium text-white">{brand.name}</h3>
                  <ul className="mt-3 space-y-1.5 text-sm">
                    {ms.map((m) => (
                      <li key={m.id}>
                        <Link href={`/estimate?model=${m.id}&service=${service.slug}`} className="text-titanium-400 hover:text-white">
                          {m.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-6 text-titanium-400">
              No models are configured for this repair yet.{" "}
              <Link href="/contact" className="text-electric-400 hover:underline">
                Contact the shop
              </Link>{" "}
              to ask about your phone.
            </p>
          )}
        </div>
      </section>

      {shownFaqs.length > 0 && (
        <section aria-labelledby="svc-faq-title" className="border-t border-graphite-800">
          <div className="container-page grid gap-12 py-20 lg:grid-cols-[1fr_1.6fr]">
            <SectionHeading id="svc-faq-title" title="Questions" />
            <FaqList faqs={shownFaqs} />
          </div>
          <FaqJsonLd items={shownFaqs.filter((f) => !f.is_demo)} />
        </section>
      )}

      <section className="border-t border-graphite-800">
        <div className="container-page flex flex-col items-start gap-6 py-16 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="type-wide text-h3 font-semibold text-white">Ready to get it fixed?</p>
            <p className="mt-1 text-titanium-400">{settings.pricingDisclaimer}</p>
          </div>
          <Button asChild size="lg">
            <Link href={`/booking?service=${service.slug}`}>Book this repair</Link>
          </Button>
        </div>
      </section>

      <ServiceJsonLd name={service.name} description={service.short_description} slug={service.slug} businessName={settings.profile.name} />
    </>
  );
}
