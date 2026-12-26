import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { WarrantyCheck } from "@/components/forms/warranty-check";

export const metadata: Metadata = {
  title: "Check a warranty",
  description: "Verify the status and terms of a repair warranty using its reference.",
  alternates: { canonical: "/warranty" },
};

export default function WarrantyPage() {
  return (
    <>
      <PageHeader crumbs={[{ label: "Warranty" }]} title="Check a warranty" intro="Enter the warranty reference from your invoice to see its status, dates and terms." />
      <div className="container-page py-14">
        <Suspense>
          <WarrantyCheck />
        </Suspense>
      </div>
    </>
  );
}
