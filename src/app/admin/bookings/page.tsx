import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AdminHeader, BookingStatusBadge, FilterBar, Table, Td, Th } from "@/components/dashboard/ui";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, NativeSelect } from "@/components/ui/form-controls";
import { EmptyState } from "@/components/ui/misc";
import { formatDate, formatDateTime, deviceName } from "@/lib/format";
import { formatPhone } from "@/lib/validations/phone";

export const metadata = { title: "Bookings" };

type Props = { searchParams: Promise<{ status?: string; from?: string; to?: string; q?: string; page?: string }> };
const PAGE = 25;
const STATUSES = ["pending", "confirmed", "converted", "cancelled", "no_show"] as const;

export default async function BookingsPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();

  let query = supabase
    .from("bookings")
    .select("id, reference, contact_name, contact_phone, status, preferred_date, preferred_slot, service_method, created_at, is_demo, device_label, phone_models(name, phone_brands(name)), repair_services(name)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);

  if (sp.status && (STATUSES as readonly string[]).includes(sp.status)) query = query.eq("status", sp.status as (typeof STATUSES)[number]);
  if (sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from)) query = query.gte("preferred_date", sp.from);
  if (sp.to && /^\d{4}-\d{2}-\d{2}$/.test(sp.to)) query = query.lte("preferred_date", sp.to);
  if (sp.q) {
    // Sanitise for PostgREST filter syntax.
    const q = sp.q.replace(/[^\p{L}\p{N}\s+-]/gu, "").trim().slice(0, 40);
    const digits = q.replace(/\D/g, "");
    if (q) query = query.or([`reference.ilike.%${q}%`, `contact_name.ilike.%${q}%`, digits.length >= 4 ? `contact_phone.ilike.%${digits}%` : null].filter(Boolean).join(","));
  }

  const { data, count, error } = await query;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const qs = (p: number) => `?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, v]) => v)), page: String(p) })}`;

  return (
    <>
      <AdminHeader title="Bookings" description={`${count ?? 0} booking${count === 1 ? "" : "s"}`} />
      <FilterBar>
        <div>
          <Label htmlFor="f-q">Search</Label>
          <Input id="f-q" name="q" defaultValue={sp.q} placeholder="Reference, name or phone" className="w-60" />
        </div>
        <div>
          <Label htmlFor="f-status">Status</Label>
          <NativeSelect id="f-status" name="status" defaultValue={sp.status ?? ""} className="w-40">
            <option value="">All</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s.replace("_", " ")}</option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <Label htmlFor="f-from">From</Label>
          <Input id="f-from" type="date" name="from" defaultValue={sp.from} className="[color-scheme:dark]" />
        </div>
        <div>
          <Label htmlFor="f-to">To</Label>
          <Input id="f-to" type="date" name="to" defaultValue={sp.to} className="[color-scheme:dark]" />
        </div>
        <Button type="submit" variant="outline">Filter</Button>
        <Button asChild variant="ghost"><Link href="/admin/bookings">Reset</Link></Button>
      </FilterBar>

      {error ? (
        <EmptyState title="Couldn't load bookings">{error.message}</EmptyState>
      ) : data?.length ? (
        <>
          <Table>
            <thead>
              <tr><Th>Customer</Th><Th>Phone</Th><Th>Repair</Th><Th>Preferred</Th><Th>Status</Th><Th>Received</Th></tr>
            </thead>
            <tbody>
              {data.map((b) => {
                const m = b.phone_models as { name: string; phone_brands: { name: string } | null } | null;
                return (
                  <tr key={b.id} className="hover:bg-graphite-950">
                    <Td>
                      <Link href={`/admin/bookings/${b.id}`} className="font-medium text-white hover:text-electric-300">{b.contact_name}</Link>
                      <p className="text-xs text-titanium-500">{b.reference} {b.is_demo && <Badge tone="warning" className="ml-1">Demo</Badge>}</p>
                    </Td>
                    <Td className="whitespace-nowrap">{formatPhone(b.contact_phone)}</Td>
                    <Td>
                      {m ? deviceName(m.phone_brands?.name, m.name) : b.device_label}
                      <p className="text-xs text-titanium-500">{(b.repair_services as { name: string } | null)?.name ?? "Inspection"}{b.service_method === "pickup" && " · pickup"}</p>
                    </Td>
                    <Td className="whitespace-nowrap">{formatDate(b.preferred_date)}</Td>
                    <Td><BookingStatusBadge status={b.status} /></Td>
                    <Td className="whitespace-nowrap text-titanium-500">{formatDateTime(b.created_at)}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          {pages > 1 && (
            <nav aria-label="Pagination" className="mt-4 flex items-center justify-between text-sm text-titanium-400">
              <span>Page {page} of {pages}</span>
              <span className="flex gap-2">
                {page > 1 && <Button asChild size="sm" variant="outline"><Link href={qs(page - 1)}>Previous</Link></Button>}
                {page < pages && <Button asChild size="sm" variant="outline"><Link href={qs(page + 1)}>Next</Link></Button>}
              </span>
            </nav>
          )}
        </>
      ) : (
        <EmptyState title="No bookings match these filters" />
      )}
    </>
  );
}
