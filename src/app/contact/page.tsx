import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { VisitSection } from "@/components/homepage/visit-section";
import { ContactForm } from "@/components/forms/contact-form";
import { getBusinessSettings } from "@/lib/business/settings";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const { profile } = await getBusinessSettings();
  return {
    title: "Contact",
    description: `Contact ${profile.name} in ${profile.city} about a phone repair: address, phone, opening hours and enquiry form.`,
    alternates: { canonical: "/contact" },
  };
}

export default async function ContactPage() {
  const settings = await getBusinessSettings();
  return (
    <>
      <PageHeader crumbs={[{ label: "Contact" }]} title="Contact the shop" intro="Questions about a repair, a quotation or an existing booking? Send a message and the shop will reply." />
      <div className="container-page grid gap-12 py-16 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <h2 className="type-wide text-h3 font-semibold text-white">Send a message</h2>
          <p className="mt-2 text-titanium-400">For a repair, booking online is quicker and gives you a tracking reference.</p>
        </div>
        <ContactForm />
      </div>
      <VisitSection settings={settings} />
    </>
  );
}
