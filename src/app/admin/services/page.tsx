import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AdminHeader, Table, Td, Th } from "@/components/dashboard/ui";
import { ServiceForm } from "@/components/dashboard/service-form";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Services & prices" };

export default async function ServicesAdmin() {
  await requireAdmin();
  const supabase = await createClient();
  const [{ data: services }, { data: avail }, { data: prices }] = await Promise.all([
    supabase.from("repair_services").select("*").order("sort_order"),
    supabase.from("model_repair_services").select("service_id, is_available"),
    supabase.from("catalog_prices").select("service_id, is_demo"),
  ]);
  const offered = new Map<string, number>();
  for (const a of avail ?? []) if (a.is_available) offered.set(a.service_id, (offered.get(a.service_id) ?? 0) + 1);
  const priced = new Map<string, { n: number; demo: boolean }>();
  for (const p of prices ?? []) if (p.service_id) {
    const cur = priced.get(p.service_id) ?? { n: 0, demo: false };
    priced.set(p.service_id, { n: cur.n + 1, demo: cur.demo || Boolean(p.is_demo) });
  }

  return (
    <>
      <AdminHeader title="Services & prices" description="Repair services, which models they're offered for, and prices per model and part grade. A model without a price shows “Contact us for a quotation”." />
      <Table>
        <thead><tr><Th>Service</Th><Th>Models offered</Th><Th>Prices set</Th><Th>Status</Th></tr></thead>
        <tbody>
          {services?.map((s) => (
            <tr key={s.id} className="hover:bg-graphite-950">
              <Td>
                <Link href={`/admin/services/${s.id}`} className="font-medium text-white hover:text-electric-300">{s.name}</Link>
                <p className="text-xs text-titanium-500">/{s.slug}</p>
              </Td>
              <Td className="tabular">{offered.get(s.id) ?? 0}</Td>
              <Td className="tabular">{priced.get(s.id)?.n ?? 0} {priced.get(s.id)?.demo && <Badge tone="warning" className="ml-1">Demo prices</Badge>}</Td>
              <Td>{s.is_active ? <Badge tone="success">Live</Badge> : <Badge>Disabled</Badge>} {s.requires_inspection && <Badge className="ml-1">Inspection first</Badge>}</Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <details className="mt-8 rounded-xl border border-graphite-800 p-5">
        <summary className="cursor-pointer font-medium text-white">Add a new service</summary>
        <div className="mt-5"><ServiceForm /></div>
      </details>
    </>
  );
}
