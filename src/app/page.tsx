import Link from "next/link";
import { Hero } from "@/components/homepage/hero";
import { ComponentExplorer, type ExplorerService } from "@/components/homepage/component-explorer";
import { ProcessSteps } from "@/components/homepage/process-steps";
import { ReviewsSection } from "@/components/homepage/reviews-section";
import { GalleryPreview } from "@/components/homepage/gallery-preview";
import { VisitSection } from "@/components/homepage/visit-section";
import { FaqList } from "@/components/repairs/faq-list";
import { ServicePriceList } from "@/components/repairs/service-price-list";
import { Button } from "@/components/ui/button";
import { Notice, SectionHeading } from "@/components/ui/misc";
import { FaqJsonLd } from "@/components/seo/json-ld";
import { getBusinessSettings, telLink, whatsappLink } from "@/lib/business/settings";
import {
  getBrands,
  getFaqs,
  getModels,
  getPublishedGallery,
  getPublishedReviews,
  getServicePriceSummary,
  getServices,
} from "@/lib/catalog/queries";

// Public, cacheable page: regenerated at most every 5 minutes.
export const revalidate = 300;

export default async function HomePage() {
  const [settings, brands, models, services, prices, faqs, reviews, gallery] = await Promise.all([
    getBusinessSettings(),
    getBrands(),
    getModels(),
    getServices(),
    getServicePriceSummary(),
    getFaqs(),
    getPublishedReviews(),
    getPublishedGallery(),
  ]);

  const catalogUnavailable = !brands.ok || !services.ok;
  const modelCount = new Map<string, number>();
  for (const m of models.data) modelCount.set(m.brand_id, (modelCount.get(m.brand_id) ?? 0) + 1);

  const explorerServices: ExplorerService[] = services.data.map((s) => ({
    slug: s.slug,
    name: s.name,
    shortDescription: s.short_description,
    component: s.component,
    fromPaise: prices.data.get(s.id)?.min ?? null,
    priceIsDemo: prices.data.get(s.id)?.isDemo ?? false,
    requiresInspection: s.requires_inspection,
  }));

  const popular = services.data.slice(0, 8);
  const generalFaqs = faqs.data.filter((f) => !f.service_id).slice(0, 7);

  return (
    <>
      <Hero
        city={settings.profile.city}
        brandCount={brands.data.length}
        whatsappHref={whatsappLink(settings, "Hi, I need help with a phone repair.")}
        telHref={telLink(settings)}
      />

      {catalogUnavailable && (
        <div className="container-page">
          <Notice tone="warning" title="Repair catalogue temporarily unavailable">
            We couldn&apos;t load the list of brands and repairs just now. You can still contact the shop directly.
          </Notice>
        </div>
      )}

      {/* Brands */}
      <section aria-labelledby="brands-title" className="border-y border-graphite-800 bg-graphite-950">
        <div className="container-page py-14">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
            <h2 id="brands-title" className="type-wide text-lg font-semibold text-white">
              Phones we repair
            </h2>
            <Link href="/devices" className="text-sm text-titanium-400 hover:text-white">
              Find your model
            </Link>
          </div>
          <ul className="mt-8 grid grid-cols-2 gap-x-8 gap-y-1 sm:grid-cols-3 lg:grid-cols-5">
            {brands.data.map((b, i) => (
              <li key={b.id} data-reveal style={{ "--i": i % 5 } as React.CSSProperties}>
                <Link
                  href={`/devices?brand=${b.slug}`}
                  className="group flex items-baseline justify-between gap-3 border-b border-graphite-800 py-3.5"
                >
                  <span className="type-wide text-lg font-medium text-titanium-200 transition-colors group-hover:text-white">
                    {b.name}
                  </span>
                  <span className="tabular text-xs text-titanium-500">{modelCount.get(b.id) ?? 0} models</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Popular repairs */}
      <section aria-labelledby="repairs-title" className="container-page py-24">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
          <div data-reveal>
            <SectionHeading
              id="repairs-title"
              title="Common repairs"
              intro="Starting prices across the models we have configured. Your exact price depends on the model and part grade, and is confirmed after inspection."
            />
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="outline">
                <Link href="/services">All repairs</Link>
              </Button>
              <Button asChild variant="ghost">
                <Link href="/estimate">Get a price for your phone</Link>
              </Button>
            </div>
          </div>
          <ServicePriceList services={popular} prices={prices.data} />
        </div>
      </section>

      <div aria-hidden className="section-divider" />
      {/* Interactive phone */}
      <section aria-labelledby="explore-title" className="py-24">
        <div className="container-page">
          <div data-reveal>
          <SectionHeading
            id="explore-title"
            title="Point to what's broken"
            intro="Choose a part of the phone to see the repairs that fix it, what they usually involve, and where to start."
          />
          </div>
          <div className="mt-12" data-reveal="fade">
            <ComponentExplorer services={explorerServices} />
          </div>
        </div>
      </section>

      <ProcessSteps />

      {/* Why us + warranty */}
      <section aria-labelledby="why-title" className="container-page py-24">
        <div className="grid gap-16 lg:grid-cols-2">
          <div>
            <SectionHeading id="why-title" title="How we handle your phone" />
            <dl className="mt-10 space-y-8">
              {[
                {
                  t: "A price before you commit",
                  d: "See an indicative price online. After inspection you receive a quotation, and paid work only starts once you approve it.",
                },
                {
                  t: "Your choice of part",
                  d: "Where more than one part grade is available for your model, each option is listed with its own price and warranty.",
                },
                {
                  t: "Every step visible",
                  d: "Track your repair from check-in to pickup with your booking reference and mobile number.",
                },
                {
                  t: "Data treated with care",
                  d: "We ask about backups before any work that could affect your data, and never promise outcomes before inspecting a device.",
                },
              ].map((item, i) => (
                <div key={item.t} data-reveal style={{ "--i": i } as React.CSSProperties} className="border-l border-graphite-700 pl-5 transition-colors hover:border-electric-500">
                  <dt className="font-medium text-white">{item.t}</dt>
                  <dd className="mt-1.5 leading-relaxed text-titanium-400">{item.d}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div data-reveal="scale" className="relative overflow-hidden rounded-2xl border border-graphite-800 bg-graphite-950 p-8 sm:p-10">
            <div aria-hidden className="parallax-slow pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-[radial-gradient(circle,rgb(47_125_255/0.18),transparent_70%)]" />
            <h2 className="type-wide relative text-h3 font-semibold text-white">Repair quality and warranty</h2>
            <p className="mt-4 leading-relaxed text-titanium-300">
              Each repaired phone goes through a quality check before handover. Warranty terms depend on the repair and the
              part grade you choose, and are shown on your quotation and invoice.
            </p>
            <p className="mt-4 leading-relaxed text-titanium-400">
              When a repair is completed, its warranty is recorded with a unique reference, so you can check its status online
              at any time.
            </p>
            <Button asChild variant="outline" className="mt-8">
              <Link href="/warranty">Check a warranty</Link>
            </Button>
          </div>
        </div>
      </section>

      <ReviewsSection reviews={reviews.data} googleProfileUrl={settings.contact.googleProfileUrl} />
      <GalleryPreview items={gallery.data} />

      {/* FAQ */}
      <section aria-labelledby="faq-title" className="container-page py-24">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
          <div data-reveal>
            <SectionHeading id="faq-title" title="Questions, answered" intro="Something else on your mind? Ask the shop directly." />
          </div>
          <div data-reveal style={{ "--i": 1 } as React.CSSProperties}>
            <FaqList faqs={generalFaqs} />
          </div>
        </div>
        <FaqJsonLd items={generalFaqs.filter((f) => !f.is_demo)} />
      </section>

      <VisitSection settings={settings} />
    </>
  );
}
