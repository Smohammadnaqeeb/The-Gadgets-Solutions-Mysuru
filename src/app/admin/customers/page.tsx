import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AdminHeader, FilterBar, Table, Td, Th } from "@/components/dashboard/ui";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/form-controls";
import { EmptyState } from "@/components/ui/misc";
import { formatDate } from "@/lib/format";
import { formatPhone } from "@/lib/validations/phone";

export const metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const supabase = await createClient();
  let q = supabase.from("customers").select("id, full_name, phone, email, profile_id, is_demo, created_at, bookings(count), repair_jobs(count)").order("created_at", { ascending: false }).limit(100);
  if (sp.q) {
    const term = sp.q.replace(/[^\p{L}\p{N}\s@.+-]/gu, "").trim().slice(0, 60);
    const digits = term.replace(/\D/g, "");
    if (term) q = q.or([`full_name.ilike.%${term}%`, `email.ilike.%${term}%`, digits.length >= 4 ? `phone.ilike.%${digits}%` : null].filter(Boolean).join(","));
  }
  const { data, error } = await q;

  return (
    <>
      <AdminHeader title="Customers" />
      <FilterBar>
        <div>
          <Label htmlFor="c-q">Search</Label>
          <Input id="c-q" name="q" defaultValue={sp.q} placeholder="Name, phone or email" className="w-64" />
        </div>
        <Button type="submit" variant="outline">Search</Button>
      </FilterBar>
      {error ? (
        <EmptyState title="Couldn't load customers">{error.message}</EmptyState>
      ) : data?.length ? (
        <Table>
          <thead><tr><Th>Name</Th><Th>Phone</Th><Th>Bookings</Th><Th>Repairs</Th><Th>Since</Th></tr></thead>
          <tbody>
            {data.map((c) => (
              <tr key={c.id} className="hover:bg-graphite-950">
                <Td>
                  <Link href={`/admin/customers/${c.id}`} className="font-medium text-white hover:text-electric-300">{c.full_name}</Link>
                  <p className="text-xs text-titanium-500">{c.email ?? ""} {c.profile_id ? <Badge className="ml-1">Account</Badge> : <Badge className="ml-1">Guest</Badge>} {c.is_demo && <Badge tone="warning">Demo</Badge>}</p>
                </Td>
                <Td className="whitespace-nowrap">{formatPhone(c.phone)}</Td>
                <Td className="tabular">{(c.bookings as unknown as { count: number }[])[0]?.count ?? 0}</Td>
                <Td className="tabular">{(c.repair_jobs as unknown as { count: number }[])[0]?.count ?? 0}</Td>
                <Td className="whitespace-nowrap">{formatDate(c.created_at)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <EmptyState title="No customers found" />
      )}
    </>
  );
}
