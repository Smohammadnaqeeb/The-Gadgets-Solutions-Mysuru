import Link from "next/link";
import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AdminHeader, FilterBar, RepairStatusBadge, Table, Td, Th } from "@/components/dashboard/ui";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, NativeSelect } from "@/components/ui/form-controls";
import { EmptyState } from "@/components/ui/misc";
import { REPAIR_STAGES } from "@/lib/tracking/types";
import { formatDate, formatDateTime, deviceName } from "@/lib/format";

export const metadata = { title: "Repairs" };

type Props = { searchParams: Promise<{ status?: string; q?: string; scope?: string }> };

export default async function RepairsPage({ searchParams }: Props) {
  const [user, sp] = await Promise.all([requireStaff(), searchParams]);
  const supabase = await createClient();
  const scope = sp.scope ?? "active";

  let query = supabase
    .from("repair_jobs")
    .select("id, reference, status, payment_status, expected_completion_date, updated_at, is_demo, device_label, phone_models(name, phone_brands(name)), repair_services(name), customers(full_name), technicians(display_name)")
    .order("updated_at", { ascending: false })
    .limit(100);
  // RLS already limits technicians to assigned jobs.
  if (sp.status && [...REPAIR_STAGES.map((s) => s.status), "cancelled"].includes(sp.status)) query = query.eq("status", sp.status as never);
  else if (scope === "active") query = query.not("status", "in", "(delivered,cancelled)");
  if (sp.q) {
    const q = sp.q.replace(/[^\p{L}\p{N}\s-]/gu, "").trim().slice(0, 40);
    if (q) query = query.ilike("reference", `%${q}%`);
  }
  const { data, error } = await query;

  return (
    <>
      <AdminHeader title="Repairs" description={user.role === "technician" ? "Jobs assigned to you." : "All repair jobs in the workshop."} />
      <FilterBar>
        <div>
          <Label htmlFor="r-q">Reference</Label>
          <Input id="r-q" name="q" defaultValue={sp.q} className="w-48" />
        </div>
        <div>
          <Label htmlFor="r-status">Status</Label>
          <NativeSelect id="r-status" name="status" defaultValue={sp.status ?? ""} className="w-56">
            <option value="">Any</option>
            {REPAIR_STAGES.map((s) => <option key={s.status} value={s.status}>{s.label}</option>)}
            <option value="cancelled">Cancelled</option>
          </NativeSelect>
        </div>
        <div>
          <Label htmlFor="r-scope">Show</Label>
          <NativeSelect id="r-scope" name="scope" defaultValue={scope} className="w-40">
            <option value="active">Active only</option>
            <option value="all">All</option>
          </NativeSelect>
        </div>
        <Button type="submit" variant="outline">Filter</Button>
      </FilterBar>

      {error ? (
        <EmptyState title="Couldn't load repairs">{error.message}</EmptyState>
      ) : data?.length ? (
        <Table>
          <thead>
            <tr><Th>Repair</Th><Th>Customer</Th><Th>Technician</Th><Th>Status</Th><Th>Due</Th><Th>Updated</Th></tr>
          </thead>
          <tbody>
            {data.map((j) => {
              const m = j.phone_models as { name: string; phone_brands: { name: string } | null } | null;
              return (
                <tr key={j.id} className="hover:bg-graphite-950">
                  <Td>
                    <Link href={`/admin/repairs/${j.id}`} className="font-medium text-white hover:text-electric-300">
                      {m ? deviceName(m.phone_brands?.name, m.name) : j.device_label}
                    </Link>
                    <p className="text-xs text-titanium-500">
                      {j.reference} · {(j.repair_services as { name: string } | null)?.name ?? "Inspection"}
                      {j.is_demo && <Badge tone="warning" className="ml-1">Demo</Badge>}
                    </p>
                  </Td>
                  <Td>{(j.customers as { full_name: string } | null)?.full_name}</Td>
                  <Td>{(j.technicians as { display_name: string } | null)?.display_name ?? <span className="text-titanium-500">Unassigned</span>}</Td>
                  <Td><RepairStatusBadge status={j.status} /></Td>
                  <Td className="whitespace-nowrap">{j.expected_completion_date ? formatDate(j.expected_completion_date) : "—"}</Td>
                  <Td className="whitespace-nowrap text-titanium-500">{formatDateTime(j.updated_at)}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      ) : (
        <EmptyState title="No repairs match">Repair jobs are created from bookings when the phone is checked in.</EmptyState>
      )}
    </>
  );
}
