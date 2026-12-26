import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { BookingForm } from "@/components/booking/booking-form";
import { Notice } from "@/components/ui/misc";
import { getBusinessSettings } from "@/lib/business/settings";
import { getFinderData } from "@/lib/catalog/finder-data";
import { getSessionUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Book a repair",
  description: "Book your smartphone repair online. No account needed. Get a booking reference to track your repair.",
  alternates: { canonical: "/booking" },
};

type Props = { searchParams: Promise<{ model?: string; service?: string; option?: string }> };

export default async function BookingPage({ searchParams }: Props) {
  const [sp, data, settings, user] = await Promise.all([searchParams, getFinderData(), getBusinessSettings(), getSessionUser()]);

  let phone: string | undefined;
  if (user) {
    const supabase = await createClient();
    const { data: profile } = await supabase.from("profiles").select("phone").eq("id", user.id).maybeSingle();
    phone = profile?.phone?.replace(/^\+91/, "") ?? undefined;
  }

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Book a repair" }]}
        title="Book a repair"
        intro="It takes about two minutes and no account is needed. You'll get a booking reference to track your repair."
      />
      <div className="container-page py-14">
        {!data.ok && (
          <Notice tone="warning" title="Some booking options couldn't be loaded" className="mb-8">
            You can still book; describe your phone in the form, or contact the shop.
          </Notice>
        )}
        <BookingForm
          data={data}
          slots={settings.timeSlots}
          maxAdvanceDays={settings.maxAdvanceDays}
          pickupEnabled={settings.features.pickupEnabled}
          whatsappEnabled={settings.features.whatsappEnabled}
          disclaimer={settings.pricingDisclaimer}
          prefill={{
            modelId: sp.model,
            serviceSlug: sp.service,
            optionId: sp.option,
            fullName: user?.fullName ?? undefined,
            email: user?.email ?? undefined,
            phone,
          }}
        />
      </div>
    </>
  );
}
