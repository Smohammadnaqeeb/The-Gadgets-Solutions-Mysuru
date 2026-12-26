import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Notice } from "@/components/ui/misc";
import { getBusinessSettings } from "@/lib/business/settings";
import { LegalText } from "@/components/layout/legal-text";

export const revalidate = 300;
export const metadata: Metadata = { title: "Privacy", alternates: { canonical: "/privacy" } };

/** Factual description of what the software does with data. The business should review it with its adviser. */
export default async function PrivacyPage() {
  const { profile, legal } = await getBusinessSettings();
  if (legal.privacy) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Privacy" }]} title="Privacy" intro={`How ${profile.name} handles your information.`} />
        <div className="container-page prose-page py-14">
          <LegalText text={legal.privacy} />
        </div>
      </>
    );
  }
  return (
    <>
      <PageHeader crumbs={[{ label: "Privacy" }]} title="Privacy" intro={`How ${profile.name} handles the information you give when booking or contacting us.`} />
      <div className="container-page prose-page space-y-6 py-14 leading-relaxed text-titanium-300">
        <Notice tone="warning">This is the default description of how this website processes data. The shop can replace it with its own reviewed privacy notice in Settings.</Notice>
        <h2 className="type-wide text-h3 font-semibold text-white">What we collect</h2>
        <p>When you book a repair or send a message we store your name, mobile number, optional email, your phone&apos;s model, the problem you describe, and your preferred appointment. If you create an account we also store your login email.</p>
        <h2 className="type-wide text-h3 font-semibold text-white">Why</h2>
        <p>Only to provide the repair: to contact you, prepare quotations and invoices, track the repair, and keep warranty records. We don&apos;t sell your data.</p>
        <h2 className="type-wide text-h3 font-semibold text-white">Messages</h2>
        <p>We send WhatsApp updates only if you tick the consent box. Email confirmations are sent to the address you give.</p>
        <h2 className="type-wide text-h3 font-semibold text-white">Payments</h2>
        <p>If online payment is offered, card and UPI details are handled by the payment provider. This site never stores card details.</p>
        <h2 className="type-wide text-h3 font-semibold text-white">Your choices</h2>
        <p>You can ask us to correct or delete your details at any time through the contact page, subject to records we must keep for invoices and warranties.</p>
      </div>
    </>
  );
}
