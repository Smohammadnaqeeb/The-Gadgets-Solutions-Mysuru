import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { ReviewsSection } from "@/components/homepage/reviews-section";
import { getBusinessSettings } from "@/lib/business/settings";
import { getPublishedReviews } from "@/lib/catalog/queries";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Customer reviews",
  description: "Genuine customer reviews from the shop's Google Business Profile.",
  alternates: { canonical: "/reviews" },
};

export default async function ReviewsPage() {
  const [reviews, settings] = await Promise.all([getPublishedReviews(), getBusinessSettings()]);
  const rated = reviews.data.filter((r) => !r.is_demo);
  const average = rated.length ? rated.reduce((a, r) => a + r.rating, 0) / rated.length : null;

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Reviews" }]}
        title="Customer reviews"
        intro={
          average !== null
            ? `Average ${average.toFixed(1)} out of 5 across ${rated.length} published review${rated.length === 1 ? "" : "s"}.`
            : "Only genuine reviews are published here."
        }
      />
      <ReviewsSection reviews={reviews.data} googleProfileUrl={settings.contact.googleProfileUrl} limit={100} />
    </>
  );
}
