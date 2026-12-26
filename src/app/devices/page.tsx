import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { RepairFinder } from "@/components/devices/repair-finder";
import { FinderSkeleton } from "@/components/devices/finder-skeleton";
import { getBusinessSettings } from "@/lib/business/settings";
import { getFinderData } from "@/lib/catalog/finder-data";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Find your phone",
  description: "Choose your phone brand and model to see available repairs, indicative prices, repair time and warranty.",
  alternates: { canonical: "/devices" },
};

export default async function DevicesPage() {
  const [data, settings] = await Promise.all([getFinderData(), getBusinessSettings()]);
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Find your phone" }]}
        title="Find your phone"
        intro="Pick your brand and model to see the repairs available for it, with indicative prices where they've been set."
      />
      <div className="container-page py-14">
        <Suspense fallback={<FinderSkeleton />}>
          <RepairFinder data={data} variant="wizard" disclaimer={settings.pricingDisclaimer} />
        </Suspense>
      </div>
    </>
  );
}
