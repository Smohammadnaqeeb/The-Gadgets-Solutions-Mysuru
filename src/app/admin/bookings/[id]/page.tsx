import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AdminHeader, BookingStatusBadge, Panel } from "@/components/dashboard/ui";
import { BookingActions } from "@/components/dashboard/booking-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getBusinessSettings } from "@/lib/business/settings";
import { formatDate, formatDateTime, formatINR, deviceName } from "@/lib/format";
import { formatPhone } from "@/lib/validations/phone";

export const metadata = { title: "Booking" };

export default async function BookingDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: b }, { data: techs }, settings, { data: job }] = await Promise.all([
    supabase
      .from("bookings")
      .select("*, phone_models(name, phone_brands(name)), repair_services(name), repair_options(name), customers(id, full_name, profile_id)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("technicians").select("id, display_name").eq("is_active", true).order("display_name"),
    getBusinessSettings(),
    supabase.from("repair_jobs").select("id").eq("booking_id", id).maybeSingle(),
  ]);
  if (!b) notFound();

  const m = b.phone_models as { name: string; phone_brands: { name: string } | null } | null;
  const slot = settings.timeSlots.find((s) => s.id === b.preferred_slot)?.label ?? b.preferred_slot;
  const c = b.customers as { id: string; full_name: string; profile_id: string | null } | null;

  const rows: [string, React.ReactNode][] = [
    ["Device", m ? deviceName(m.phone_brands?.name, m.name) : b.device_label],
    ["Repair", (b.repair_services as { name: string } | null)?.name ?? "Inspection"],
    ["Part option", (b.repair_options as { name: string } | null)?.name ?? "—"],
    ["Indicative quote", b.quoted_price_paise ? formatINR(b.quoted_price_paise) : "Not priced"],
    ["Problem", <span key="p" className="whitespace-pre-line">{b.issue_description}</span>],
    ["Preferred", `${formatDate(b.preferred_date)}, ${slot}`],
    ["Handover", b.service_method === "pickup" ? `Pickup: ${b.pickup_address}` : "Visit the shop"],
    ["Notes", b.notes ?? "—"],
  ];

  return (
    <>
      <AdminHeader
        title={b.contact_name}
        description={`${b.reference} · received ${formatDateTime(b.created_at)}`}
        actions={
          <>
            <BookingStatusBadge status={b.status} />
            {b.is_demo && <Badge tone="warning">Demo</Badge>}
          </>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Booking details">
          <dl className="divide-y divide-graphite-850">
            {rows.map(([k, v]) => (
              <div key={k} className="grid gap-1 py-2.5 text-sm sm:grid-cols-[9rem_1fr]">
                <dt className="text-titanium-500">{k}</dt>
                <dd className="text-titanium-200">{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <div className="space-y-6">
          <Panel title="Customer">
            <p className="text-white">{b.contact_name}</p>
            <p className="mt-1 text-sm"><a href={`tel:${b.contact_phone}`} className="text-electric-400 hover:underline">{formatPhone(b.contact_phone)}</a></p>
            {b.contact_email && <p className="text-sm text-titanium-300">{b.contact_email}</p>}
            <p className="mt-2 text-xs text-titanium-500">
              {c?.profile_id ? "Has an account" : "Guest booking"} · WhatsApp consent: {b.whatsapp_consent ? "yes" : "no"}
            </p>
            {c && <Link href={`/admin/customers/${c.id}`} className="mt-3 inline-block text-sm text-electric-400 hover:underline">Customer history</Link>}
          </Panel>
          <Panel title="Actions">
            {job ? (
              <Button asChild><Link href={`/admin/repairs/${job.id}`}>Open repair job</Link></Button>
            ) : (
              <BookingActions bookingId={b.id} status={b.status} technicians={techs ?? []} />
            )}
            {b.cancel_reason && <p className="mt-4 text-sm text-titanium-400">Cancellation reason: {b.cancel_reason}</p>}
          </Panel>
        </div>
      </div>
    </>
  );
}
