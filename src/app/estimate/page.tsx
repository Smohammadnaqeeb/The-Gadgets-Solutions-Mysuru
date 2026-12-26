import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { RepairFinder } from "@/components/devices/repair-finder";
import { Skeleton } from "@/components/ui/misc";
import { getBusinessSettings } from "@/lib/business/settings";
import { getFinderData } from "@/lib/catalog/finder-data";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Repair price estimate",
  description: "Get an indicative smartphone repair price for your exact model and part grade, with repair time and warranty.",
  alternates: { canonical: "/estimate" },
};

export default async function EstimatePage() {
  const [data, settings] = await Promise.all([getFinderData(), getBusinessSettings()]);
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Price estimate" }]}
        title="Repair price estimate"
        intro="Prices come straight from the shop's price list. Where no price has been set, you'll be asked to request a quotation instead."
      />
      <div className="container-page py-14">
        <Suspense fallback={<Skeleton className="h-96" />}>
          <RepairFinder data={data} variant="calculator" disclaimer={settings.pricingDisclaimer} />
        </Suspense>
      </div>
    </>
  );
}
