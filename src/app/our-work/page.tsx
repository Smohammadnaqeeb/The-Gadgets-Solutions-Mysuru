import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { BeforeAfter } from "@/components/homepage/gallery-preview";
import { EmptyState } from "@/components/ui/misc";
import { getPublishedGallery, getServices } from "@/lib/catalog/queries";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Our work",
  description: "Before-and-after photos of real smartphone repairs completed at the workshop.",
  alternates: { canonical: "/our-work" },
};

export default async function OurWorkPage() {
  const [gallery, services] = await Promise.all([getPublishedGallery(), getServices()]);
  const serviceName = new Map(services.data.map((s) => [s.id, s.name]));

  return (
    <>
      <PageHeader crumbs={[{ label: "Our work" }]} title="Our work" intro="Real repairs, photographed before and after. Every photo here comes from a completed job." />
      <div className="container-page py-16">
        {gallery.data.length ? (
          <ul className="grid gap-12 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.data.map((g) => (
              <li key={g.id}>
                <BeforeAfter item={g} />
                <dl className="mt-3 space-y-1 text-sm">
                  {g.service_id && serviceName.get(g.service_id) && (
                    <div className="flex gap-2">
                      <dt className="text-titanium-500">Repair</dt>
                      <dd className="text-titanium-300">{serviceName.get(g.service_id)}</dd>
                    </div>
                  )}
                  {g.result && (
                    <div className="flex gap-2">
                      <dt className="text-titanium-500">Result</dt>
                      <dd className="text-titanium-300">{g.result}</dd>
                    </div>
                  )}
                </dl>
                {g.description && <p className="mt-2 text-sm leading-relaxed text-titanium-400">{g.description}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No repair photos published yet">
            The shop adds before-and-after photos from completed repairs through the dashboard. Check back soon.
          </EmptyState>
        )}
      </div>
    </>
  );
}
