import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AdminHeader, BookingStatusBadge, Panel, RepairStatusBadge } from "@/components/dashboard/ui";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatINR } from "@/lib/format";
import { formatPhone } from "@/lib/validations/phone";

export const metadata = { title: "Customer" };

export default async function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();
  const { data: c } = await supabase.from("customers").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  const [bookings, repairs, invoices, warranties] = await Promise.all([
    supabase.from("bookings").select("id, reference, status, preferred_date, device_label, phone_models(name)").eq("customer_id", id).order("created_at", { ascending: false }),
    supabase.from("repair_jobs").select("id, reference, status, payment_status, device_label, phone_models(name), repair_services(name)").eq("customer_id", id).order("created_at", { ascending: false }),
    supabase.from("invoices").select("id, number, status, total_paise, amount_paid_paise, issued_at").eq("customer_id", id).order("created_at", { ascending: false }),
    supabase.from("warranties").select("id, reference, status, end_date, coverage").eq("customer_id", id).order("created_at", { ascending: false }),
  ]);
  const spent = (invoices.data ?? []).reduce((a, i) => a + i.amount_paid_paise, 0);

  return (
    <>
      <AdminHeader title={c.full_name} description={`${formatPhone(c.phone)}${c.email ? ` · ${c.email}` : ""} · customer since ${formatDate(c.created_at)}`} actions={<>{c.profile_id ? <Badge>Has account</Badge> : <Badge>Guest</Badge>}<Badge>WhatsApp {c.whatsapp_opt_in ? "opted in" : "not opted in"}</Badge></>} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title={`Repairs (${repairs.data?.length ?? 0})`}>
          <ul className="space-y-2 text-sm">
            {repairs.data?.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/admin/repairs/${r.id}`} className="text-white hover:text-electric-300">{(r.phone_models as { name: string } | null)?.name ?? r.device_label} · {(r.repair_services as { name: string } | null)?.name ?? "Inspection"}</Link>
                <RepairStatusBadge status={r.status} />
              </li>
            ))}
            {!repairs.data?.length && <li className="text-titanium-500">None</li>}
          </ul>
        </Panel>
        <Panel title={`Bookings (${bookings.data?.length ?? 0})`}>
          <ul className="space-y-2 text-sm">
            {bookings.data?.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/admin/bookings/${b.id}`} className="text-white hover:text-electric-300">{b.reference} · {(b.phone_models as { name: string } | null)?.name ?? b.device_label}</Link>
                <span className="flex items-center gap-2 text-titanium-500">{formatDate(b.preferred_date)} <BookingStatusBadge status={b.status} /></span>
              </li>
            ))}
            {!bookings.data?.length && <li className="text-titanium-500">None</li>}
          </ul>
        </Panel>
        <Panel title={`Invoices · ${formatINR(spent)} paid`}>
          <ul className="space-y-2 text-sm">
            {invoices.data?.map((i) => (
              <li key={i.id} className="flex justify-between gap-2 text-titanium-300">
                <a href={`/api/documents/invoice/${i.id}`} className="hover:text-white">{i.number}</a>
                <span className="tabular">{formatINR(i.total_paise)} <Badge className="ml-1">{i.status}</Badge></span>
              </li>
            ))}
            {!invoices.data?.length && <li className="text-titanium-500">None</li>}
          </ul>
        </Panel>
        <Panel title="Warranties">
          <ul className="space-y-2 text-sm">
            {warranties.data?.map((w) => (
              <li key={w.id} className="flex justify-between gap-2 text-titanium-300">
                <span>{w.reference} · {w.coverage}</span>
                <span>until {formatDate(w.end_date)} <Badge className="ml-1">{w.status}</Badge></span>
              </li>
            ))}
            {!warranties.data?.length && <li className="text-titanium-500">None</li>}
          </ul>
        </Panel>
      </div>
    </>
  );
}
