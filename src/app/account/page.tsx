import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Notice } from "@/components/ui/misc";
import { LinkBookingForm, ProfileForm, QuotationResponse } from "@/components/forms/account-forms";
import { REPAIR_STAGES } from "@/lib/tracking/types";
import { formatDate, formatINR } from "@/lib/format";
import { getBusinessSettings } from "@/lib/business/settings";
import { integrationStatus } from "@/lib/env.server";
import { PayInvoiceButton } from "@/components/forms/pay-invoice-button";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

const STATUS_LABEL = Object.fromEntries(REPAIR_STAGES.map((s) => [s.status, s.label])) as Record<string, string>;
const BOOKING_LABEL: Record<string, string> = { pending: "Awaiting confirmation", confirmed: "Confirmed", converted: "In repair", cancelled: "Cancelled", no_show: "Missed" };

type Props = { searchParams: Promise<{ denied?: string; password?: string }> };

function Section({ title, children, id }: { title: string; children: React.ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="border-t border-graphite-800 py-12">
      <h2 id={id} className="type-wide text-h3 font-semibold text-white">
        {title}
      </h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export default async function AccountPage({ searchParams }: Props) {
  const [user, sp] = await Promise.all([requireUser("/account"), searchParams]);
  const supabase = await createClient();

  // RLS limits every query below to the signed-in customer's own records.
  const [profile, bookings, repairs, quotations, invoices, warranties] = await Promise.all([
    supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle(),
    supabase
      .from("bookings")
      .select("id, reference, status, preferred_date, created_at, device_label, phone_models(name), repair_services(name)")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("repair_jobs")
      .select("id, reference, status, expected_completion_date, payment_status, updated_at, device_label, phone_models(name), repair_services(name)")
      .order("updated_at", { ascending: false })
      .limit(50),
    supabase
      .from("quotations")
      .select("id, number, status, total_paise, valid_until, repair_job_id, repair_jobs(reference), quotation_items(description, quantity, line_total_paise, sort_order)")
      .order("created_at", { ascending: false }),
    supabase.from("invoices").select("id, number, status, total_paise, amount_paid_paise, issued_at").order("created_at", { ascending: false }),
    supabase.from("warranties").select("id, reference, status, start_date, end_date, coverage").order("created_at", { ascending: false }),
  ]);

  const openBookings = (bookings.data ?? []).filter((b) => b.status !== "converted");
  const settings = await getBusinessSettings();
  const canPayOnline = settings.features.onlinePaymentsEnabled && integrationStatus().razorpay;

  return (
    <div className="container-page py-14">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="type-machined text-h1 text-white">Your account</h1>
          <p className="mt-2 text-titanium-400">{user.fullName ?? user.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {user.role !== "customer" && (
            <Button asChild variant="outline">
              <Link href="/admin">Open dashboard</Link>
            </Button>
          )}
          <Button asChild>
            <Link href="/booking">Book a repair</Link>
          </Button>
          <form action={signOut}>
            <Button type="submit" variant="ghost">
              Sign out
            </Button>
          </form>
        </div>
      </div>

      {sp.denied && <Notice tone="warning" className="mt-8">That area is for shop staff only.</Notice>}
      {sp.password && <Notice className="mt-8">Your password has been updated.</Notice>}

      <div className="mt-10">
        <Section id="repairs" title="Repairs">
          {repairs.data?.length ? (
            <ul className="divide-y divide-graphite-800 border-y border-graphite-800">
              {repairs.data.map((r) => (
                <li key={r.id} className="grid gap-2 py-5 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div>
                    <p className="font-medium text-white">
                      {(r.phone_models as { name: string } | null)?.name ?? r.device_label} ·{" "}
                      <span className="text-titanium-300">{(r.repair_services as { name: string } | null)?.name ?? "Inspection"}</span>
                    </p>
                    <p className="mt-0.5 text-sm text-titanium-500">
                      {r.reference}
                      {r.expected_completion_date && ` · expected ${formatDate(r.expected_completion_date)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={r.status === "ready_for_pickup" ? "success" : r.status === "cancelled" ? "danger" : "electric"}>{STATUS_LABEL[r.status] ?? r.status}</Badge>
                    <Link href={`/track?ref=${r.reference}`} className="text-sm text-electric-400 hover:underline">
                      Details
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No repairs yet">Repairs appear here once your phone is checked in at the shop.</EmptyState>
          )}
        </Section>

        <Section id="bookings" title="Bookings">
          {openBookings.length ? (
            <ul className="divide-y divide-graphite-800 border-y border-graphite-800">
              {openBookings.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div>
                    <p className="text-white">
                      {(b.phone_models as { name: string } | null)?.name ?? b.device_label} · {(b.repair_services as { name: string } | null)?.name ?? "Inspection"}
                    </p>
                    <p className="text-sm text-titanium-500">
                      {b.reference} · preferred {formatDate(b.preferred_date)}
                    </p>
                  </div>
                  <Badge>{BOOKING_LABEL[b.status]}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No open bookings" action={<Button asChild variant="outline"><Link href="/booking">Book a repair</Link></Button>} />
          )}
          <div className="mt-8 rounded-xl border border-graphite-800 p-6">
            <p className="font-medium text-white">Booked as a guest before?</p>
            <p className="mt-1 text-sm text-titanium-400">Link it to this account with the booking reference and the mobile number you used.</p>
            <div className="mt-5">
              <LinkBookingForm />
            </div>
          </div>
        </Section>

        <Section id="quotations" title="Quotations">
          {quotations.data?.length ? (
            <ul className="space-y-4">
              {quotations.data.map((q) => (
                <li key={q.id} className="rounded-xl border border-graphite-800 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-medium text-white">
                      {q.number} <span className="text-sm font-normal text-titanium-500">for {(q.repair_jobs as { reference: string } | null)?.reference}</span>
                    </p>
                    <Badge tone={q.status === "sent" ? "electric" : q.status === "approved" ? "success" : "neutral"}>{q.status}</Badge>
                  </div>
                  <ul className="mt-4 space-y-1.5 text-sm">
                    {[...(q.quotation_items ?? [])].sort((a, b) => a.sort_order - b.sort_order).map((it, i) => (
                      <li key={i} className="flex justify-between gap-4 text-titanium-300">
                        <span>{it.description}{it.quantity > 1 && ` × ${it.quantity}`}</span>
                        <span className="tabular">{formatINR(it.line_total_paise)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="tabular mt-3 flex justify-between border-t border-graphite-800 pt-3 font-semibold text-white">
                    <span>Total</span>
                    <span>{formatINR(q.total_paise)}</span>
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <a href={`/api/documents/quotation/${q.id}`} className="text-sm text-electric-400 hover:underline">
                      Download PDF
                    </a>
                    {q.status === "sent" && <QuotationResponse quotationId={q.id} />}
                  </div>
                  {q.valid_until && q.status === "sent" && <p className="mt-2 text-xs text-titanium-500">Valid until {formatDate(q.valid_until)}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No quotations yet">After inspection, your quotation appears here for approval.</EmptyState>
          )}
        </Section>

        <Section id="invoices" title="Invoices">
          {invoices.data?.length ? (
            <ul className="divide-y divide-graphite-800 border-y border-graphite-800">
              {invoices.data.map((inv) => (
                <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div>
                    <p className="text-white">{inv.number}</p>
                    <p className="text-sm text-titanium-500">{inv.issued_at ? formatDate(inv.issued_at) : "—"}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="tabular text-titanium-200">{formatINR(inv.total_paise)}</span>
                    <Badge tone={inv.status === "paid" ? "success" : "warning"}>{inv.status === "paid" ? "Paid" : `Due ${formatINR(inv.total_paise - inv.amount_paid_paise)}`}</Badge>
                    <a href={`/api/documents/invoice/${inv.id}`} className="text-sm text-electric-400 hover:underline">
                      PDF
                    </a>
                    {canPayOnline && inv.status === "issued" && inv.total_paise > inv.amount_paid_paise && <PayInvoiceButton invoiceId={inv.id} />}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No invoices yet" />
          )}
        </Section>

        <Section id="warranties" title="Warranties">
          {warranties.data?.length ? (
            <ul className="divide-y divide-graphite-800 border-y border-graphite-800">
              {warranties.data.map((w) => (
                <li key={w.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div>
                    <p className="text-white">{w.reference}</p>
                    <p className="text-sm text-titanium-500">
                      {w.coverage} · until {formatDate(w.end_date)}
                    </p>
                  </div>
                  <Link href={`/warranty?ref=${w.reference}`} className="text-sm text-electric-400 hover:underline">
                    View terms
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No warranties yet">A warranty is recorded here when a repair is completed.</EmptyState>
          )}
        </Section>

        <Section id="profile" title="Profile">
          <ProfileForm fullName={profile.data?.full_name ?? ""} phone={profile.data?.phone?.replace(/^\+91/, "") ?? ""} />
        </Section>
      </div>
    </div>
  );
}
