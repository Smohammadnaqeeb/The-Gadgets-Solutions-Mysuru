import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { TrackForm } from "@/components/tracking/track-form";
import { getBusinessSettings } from "@/lib/business/settings";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Track your repair",
  description: "Check the status of your phone repair with your booking reference and mobile number.",
  alternates: { canonical: "/track" },
};

export default async function TrackPage() {
  const settings = await getBusinessSettings();
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Track repair" }]}
        title="Track your repair"
        intro={
          <>
            Enter the reference from your booking confirmation and the mobile number you booked with. Signed-in customers can
            also see every repair in <Link href="/account" className="text-electric-400 hover:underline">their account</Link>.
          </>
        }
      />
      <div className="container-page py-14">
        <Suspense>
          <TrackForm slots={settings.timeSlots} />
        </Suspense>
      </div>
    </>
  );
}
