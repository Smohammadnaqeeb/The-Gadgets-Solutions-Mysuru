import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { LegalText } from "@/components/layout/legal-text";
import { EmptyState } from "@/components/ui/misc";
import { getBusinessSettings } from "@/lib/business/settings";

export const revalidate = 300;
export const metadata: Metadata = { title: "Terms of service", alternates: { canonical: "/terms" } };

/** Terms are written by the business (Admin → Settings). Nothing is invented here. */
export default async function TermsPage() {
  const { legal, profile } = await getBusinessSettings();
  return (
    <>
      <PageHeader crumbs={[{ label: "Terms" }]} title="Terms of service" intro={`The terms under which ${profile.name} carries out repairs.`} />
      <div className="container-page prose-page py-14">
        {legal.terms ? (
          <LegalText text={legal.terms} />
        ) : (
          <EmptyState title="Terms not yet published">
            The shop hasn&apos;t published its terms of service yet. Your quotation and invoice state the price, warranty and
            conditions for your specific repair. Ask the shop if you have questions.
          </EmptyState>
        )}
      </div>
    </>
  );
}
