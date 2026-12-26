import { requireAdmin } from "@/lib/auth/session";
import { purgeDemoData, saveSettings } from "@/app/admin/manage-actions";
import { getBusinessSettings } from "@/lib/business/settings";
import { integrationStatus } from "@/lib/env.server";
import { AdminHeader, Panel } from "@/components/dashboard/ui";
import { ActionForm } from "@/components/dashboard/action-form";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Textarea } from "@/components/ui/form-controls";
import { Notice } from "@/components/ui/misc";

export const metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

function Check({ name, label, checked, hint }: { name: string; label: string; checked: boolean; hint?: string }) {
  return (
    <label className="flex gap-3 text-sm text-titanium-200">
      <input type="checkbox" name={name} defaultChecked={checked} className="mt-0.5 accent-[var(--color-electric-500)]" />
      <span>{label}{hint && <span className="block text-xs text-titanium-500">{hint}</span>}</span>
    </label>
  );
}

export default async function SettingsPage() {
  await requireAdmin();
  const s = await getBusinessSettings();
  const integrations = integrationStatus();
  const hours = s.hours?.map((h) => `${h.day} ${h.open}-${h.close}`).join("\n") ?? "";

  return (
    <>
      <AdminHeader title="Settings" description="Business details shown across the website. Empty fields show “not yet published” rather than a made-up value." />
      <Panel title="Integrations" className="mb-6">
        <ul className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-5">
          {[
            ["AI assistant (OpenAI)", integrations.ai],
            ["Payments (Razorpay)", integrations.razorpay],
            ["WhatsApp Business", integrations.whatsapp],
            ["Email (Resend)", integrations.email],
            ["Google reviews (Places)", integrations.googleReviews],
          ].map(([label, ok]) => (
            <li key={label as string} className="flex items-center justify-between gap-2 rounded-lg border border-graphite-800 px-3 py-2">
              <span className="text-titanium-300">{label}</span>
              <Badge tone={ok ? "success" : "neutral"}>{ok ? "Credentials set" : "Not configured"}</Badge>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-titanium-500">Credentials are server environment variables (see .env.example). &ldquo;Credentials set&rdquo; does not mean the integration has been tested.</p>
      </Panel>

      <ActionForm action={saveSettings} submitLabel="Save settings" resetOnSuccess={false} className="space-y-6">
        <Panel title="Business profile">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="name" label="Business name"><Input name="name" defaultValue={s.profile.name} required /></Field>
            <Field id="tagline" label="Tagline"><Input name="tagline" defaultValue={s.profile.tagline} /></Field>
            <Field id="city" label="City"><Input name="city" defaultValue={s.profile.city} /></Field>
            <Field id="region" label="State"><Input name="region" defaultValue={s.profile.region} /></Field>
            <Field id="postal_code" label="PIN code" optional><Input name="postal_code" defaultValue={s.profile.postalCode ?? ""} /></Field>
            <Field id="founded_year" label="Year founded" optional hint="Only if confirmed."><Input name="founded_year" type="number" defaultValue={s.profile.foundedYear ?? ""} /></Field>
            <Field id="description" label="About the business" optional hint="Shown on the About page. Use only verified facts." className="sm:col-span-2"><Textarea name="description" rows={5} defaultValue={s.profile.description ?? ""} /></Field>
            <Field id="logo" label="Logo" optional hint={s.logoPath ? "A logo is set. Upload a new file to replace it." : "PNG, WebP, JPEG or AVIF up to 5 MB. Without a logo, a text wordmark is shown."}>
              <Input name="logo" type="file" accept="image/png,image/webp,image/jpeg,image/avif" className="h-auto py-2" />
            </Field>
            {s.logoPath && <div className="flex items-end pb-3"><Check name="remove_logo" label="Remove the logo (use the text wordmark)" checked={false} /></div>}
            <div className="sm:col-span-2"><Check name="name_verified" label="Business details have been verified by the owner" checked={s.profile.nameVerified} /></div>
          </div>
        </Panel>

        <Panel title="Contact and location">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="phone" label="Phone" optional><Input name="phone" type="tel" defaultValue={s.contact.phone ?? ""} placeholder="+91…" /></Field>
            <Field id="whatsapp" label="WhatsApp number" optional><Input name="whatsapp" type="tel" defaultValue={s.contact.whatsapp ?? ""} placeholder="+91…" /></Field>
            <Field id="email" label="Email" optional><Input name="email" type="email" defaultValue={s.contact.email ?? ""} /></Field>
            <Field id="address" label="Address" optional><Input name="address" defaultValue={s.contact.address ?? ""} /></Field>
            <Field id="maps_url" label="Google Maps link" optional><Input name="maps_url" type="url" defaultValue={s.contact.mapsUrl ?? ""} /></Field>
            <Field id="google_profile_url" label="Google Business Profile link" optional><Input name="google_profile_url" type="url" defaultValue={s.contact.googleProfileUrl ?? ""} /></Field>
            <Field id="maps_embed_url" label="Google Maps embed URL" optional hint="Maps → Share → Embed a map → copy the src link." className="sm:col-span-2"><Input name="maps_embed_url" type="url" defaultValue={s.contact.mapsEmbedUrl ?? ""} /></Field>
            <Field id="google_place_id" label="Google Place ID" optional><Input name="google_place_id" defaultValue={s.contact.googlePlaceId ?? ""} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field id="latitude" label="Latitude" optional><Input name="latitude" type="number" step="any" defaultValue={s.contact.latitude ?? ""} /></Field>
              <Field id="longitude" label="Longitude" optional><Input name="longitude" type="number" step="any" defaultValue={s.contact.longitude ?? ""} /></Field>
            </div>
            <Field id="hours" label="Opening hours" optional hint="One line per day, e.g. “mon 10:00-20:00”. Leave out closed days." ><Textarea name="hours" rows={7} defaultValue={hours} /></Field>
            <Field id="service_area" label="Service / pickup area" optional><Textarea name="service_area" rows={3} defaultValue={s.serviceArea ?? ""} /></Field>
          </div>
        </Panel>

        <Panel title="Terms and privacy">
          <div className="grid gap-4">
            <Field id="legal_terms" label="Terms of service" optional hint="Shown on /terms. Leave empty to show “not yet published”. Have this reviewed by your adviser."><Textarea name="legal_terms" rows={8} defaultValue={s.legal.terms ?? ""} /></Field>
            <Field id="legal_privacy" label="Privacy notice" optional hint="Shown on /privacy. Leave empty to show the default description of how this website handles data."><Textarea name="legal_privacy" rows={8} defaultValue={s.legal.privacy ?? ""} /></Field>
          </div>
        </Panel>

        <Panel title="Booking and features">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="time_slots" label="Booking time slots" hint="One per line, in order."><Textarea name="time_slots" rows={6} defaultValue={s.timeSlots.map((t) => t.label).join("\n")} /></Field>
            <Field id="pricing_disclaimer" label="Price disclaimer"><Textarea name="pricing_disclaimer" rows={3} defaultValue={s.pricingDisclaimer} /></Field>
            <div className="space-y-3 sm:col-span-2">
              <Check name="pickup_enabled" label="Offer doorstep pickup and delivery" checked={s.features.pickupEnabled} hint="Describe the area under “Service / pickup area”." />
              <Check name="whatsapp_enabled" label="Ask customers for WhatsApp update consent" checked={s.features.whatsappEnabled} hint={integrations.whatsapp ? undefined : "Messages are only sent once WhatsApp Business credentials are configured."} />
              <Check name="online_payments_enabled" label="Enable online payments" checked={s.features.onlinePaymentsEnabled} hint={integrations.razorpay ? undefined : "Requires Razorpay credentials."} />
              <Check name="ai_assistant_enabled" label="Show the AI repair assistant" checked={s.features.aiAssistantEnabled} hint={integrations.ai ? undefined : "Requires an OpenAI API key (paid)."} />
              <Check name="customer_accounts_enabled" label="Allow customer accounts" checked={s.features.customerAccountsEnabled} />
              <Check name="demo_mode" label="Show the “preview site / demo data” notice" checked={s.demoMode} hint="Turn off only once real prices and details are in place." />
            </div>
          </div>
        </Panel>
      </ActionForm>

      <Panel title="Remove demo data" className="mt-10 border-danger/30">
        <Notice tone="warning" className="mb-4">Permanently deletes all records marked as demo: sample brands, models, services, prices, FAQs, bookings, repairs and inventory. Your own entries are kept. This can&apos;t be undone. Owner only.</Notice>
        <ActionForm action={purgeDemoData} submitLabel="Delete demo data" submitVariant="danger" confirm="Permanently delete all demo data? This cannot be undone.">
          <Field id="confirm" label="Type DELETE DEMO DATA to confirm"><Input name="confirm" autoComplete="off" /></Field>
        </ActionForm>
      </Panel>
    </>
  );
}
