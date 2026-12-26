import Link from "next/link";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, SectionHeading } from "@/components/ui/misc";
import type { Review } from "@/lib/catalog/queries";
import { formatDate } from "@/lib/format";

export function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={className} role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} aria-hidden className={`inline size-4 ${n <= rating ? "fill-titanium-200 text-titanium-200" : "text-graphite-600"}`} />
      ))}
    </span>
  );
}

/**
 * Only genuine, admin-published reviews are shown (no fabricated testimonials).
 * With none yet, the section says so and links to the Google profile if known.
 */
export function ReviewsSection({ reviews, googleProfileUrl, limit = 6 }: { reviews: Review[]; googleProfileUrl: string | null; limit?: number }) {
  const shown = reviews.slice(0, limit);
  return (
    <section aria-labelledby="reviews-title" className="border-t border-graphite-800 py-24">
      <div className="container-page">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div data-reveal><SectionHeading id="reviews-title" title="What customers say" /></div>
          {googleProfileUrl && (
            <Button asChild variant="outline" size="sm">
              <a href={googleProfileUrl} target="_blank" rel="noopener noreferrer">
                Read reviews on Google
              </a>
            </Button>
          )}
        </div>

        {shown.length ? (
          <>
            <ul className="mt-12 grid gap-px overflow-hidden rounded-xl border border-graphite-800 bg-graphite-800 md:grid-cols-2 lg:grid-cols-3">
              {shown.map((r) => (
                <li key={r.id} className="flex flex-col bg-black p-7">
                  <Stars rating={r.rating} />
                  {r.body && <blockquote className="mt-4 flex-1 leading-relaxed text-titanium-200">{r.body}</blockquote>}
                  <p className="mt-6 text-sm text-titanium-400">
                    {r.author_name}
                    {r.review_date && <span className="text-titanium-500">, {formatDate(r.review_date)}</span>}
                    {r.source === "google" && <span className="text-titanium-500"> on Google</span>}
                  </p>
                </li>
              ))}
            </ul>
            {reviews.length > limit && (
              <Link href="/reviews" className="mt-6 inline-block text-sm text-electric-400 hover:underline">
                See all {reviews.length} reviews
              </Link>
            )}
          </>
        ) : (
          <EmptyState title="No reviews published yet" className="mt-12">
            Genuine customer reviews will appear here once they&apos;re added from the shop&apos;s Google Business Profile.
            We don&apos;t publish testimonials we can&apos;t verify.
          </EmptyState>
        )}
      </div>
    </section>
  );
}
