import Link from "next/link";
import Image from "next/image";
import { EmptyState, SectionHeading } from "@/components/ui/misc";
import { publicMediaUrl, type GalleryImage } from "@/lib/catalog/queries";

/** Before/after pair. Only real uploaded repair photos are ever shown. */
export function BeforeAfter({ item, sizes = "(min-width: 1024px) 33vw, 100vw" }: { item: GalleryImage; sizes?: string }) {
  const before = publicMediaUrl(item.before_path);
  const after = publicMediaUrl(item.after_path);
  return (
    <figure>
      <div className="grid grid-cols-2 gap-1 overflow-hidden rounded-lg">
        {[
          { src: before, label: "Before" },
          { src: after, label: "After" },
        ].map(({ src, label }) => (
          <div key={label} className="relative aspect-[3/4] bg-graphite-900">
            {src ? (
              <Image src={src} alt={`${label}: ${item.title}`} fill sizes={sizes} className="parallax-zoom object-cover" />
            ) : (
              <span className="absolute inset-0 flex items-center justify-center text-xs text-titanium-500">No photo</span>
            )}
            <span className="absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[0.6875rem] text-titanium-200">{label}</span>
          </div>
        ))}
      </div>
      <figcaption className="mt-3">
        <p className="font-medium text-white">{item.title}</p>
        {item.problem && <p className="mt-0.5 text-sm text-titanium-400">{item.problem}</p>}
      </figcaption>
    </figure>
  );
}

export function GalleryPreview({ items }: { items: GalleryImage[] }) {
  return (
    <section aria-labelledby="work-title" className="border-t border-graphite-800 py-24">
      <div className="container-page">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div data-reveal><SectionHeading id="work-title" title="Before and after" intro="Real repairs from the workbench." /></div>
          {items.length > 0 && (
            <Link href="/our-work" className="text-sm text-electric-400 hover:underline">
              See all our work
            </Link>
          )}
        </div>
        {items.length ? (
          <div className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
            {items.slice(0, 3).map((g, i) => (
              <div key={g.id} data-reveal style={{ "--i": i } as React.CSSProperties}>
                <BeforeAfter item={g} />
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="Repair photos coming soon" className="mt-12">
            Before-and-after photos are added by the shop from real completed repairs.
          </EmptyState>
        )}
      </div>
    </section>
  );
}
