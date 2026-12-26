import Link from "next/link";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AdminHeader, Panel, StatCard, Table, Td, Th } from "@/components/dashboard/ui";
import { EmptyState, Notice } from "@/components/ui/misc";
import { formatINR } from "@/lib/format";

export const metadata = { title: "Reports" };

type Report = {
  range_days: number;
  daily_bookings: { day: string; count: number }[];
  monthly_revenue: { month: string; paise: number }[];
  by_category: { name: string; count: number; completed: number }[];
  technicians: { name: string; active: number; completed: number; avg_hours: number | null }[];
  inventory: { items: number; units: number; value_cost_paise: number; value_retail_paise: number; low_stock: number; used_in_range: number };
  retention: { customers: number; repeat: number; rate: number };
};

/** Simple accessible bar chart: each bar labelled with its value; table fallback via sr-only list. */
function Bars({ data, label, format = (n: number) => String(n) }: { data: { key: string; value: number; tick: string }[]; label: string; format?: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <figure>
      <div className="flex h-40 items-end gap-[3px]" aria-hidden>
        {data.map((d) => (
          <div key={d.key} className="group relative flex h-full flex-1 flex-col justify-end">
            <div className="rounded-t-sm bg-electric-500/80 transition-colors group-hover:bg-electric-400" style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 2 : 0 }} />
            <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-graphite-800 px-1.5 py-0.5 text-[0.6875rem] text-white group-hover:block">{d.tick}: {format(d.value)}</span>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[0.6875rem] text-titanium-500" aria-hidden>
        <span>{data[0]?.tick}</span>
        <span>{data[data.length - 1]?.tick}</span>
      </div>
      <figcaption className="sr-only">{label}</figcaption>
      <ul className="sr-only">{data.map((d) => <li key={d.key}>{d.tick}: {format(d.value)}</li>)}</ul>
    </figure>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ days?: string; demo?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const days = [7, 30, 90, 365].includes(Number(sp.days)) ? Number(sp.days) : 30;
  const includeDemo = sp.demo === "1";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("report_data", { p_days: days, p_include_demo: includeDemo });
  const r = data as Report | null;

  const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
  const monthFmt = new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit" });

  return (
    <>
      <AdminHeader
        title="Reports"
        description="Computed from live bookings, repairs, payments and stock."
        actions={
          <nav className="flex flex-wrap gap-1 text-sm" aria-label="Range">
            {[7, 30, 90, 365].map((d) => (
              <Link key={d} href={`?days=${d}${includeDemo ? "&demo=1" : ""}`} className={`rounded-full border px-3 py-1 ${d === days ? "border-electric-500 text-white" : "border-graphite-700 text-titanium-400"}`}>{d === 365 ? "1 year" : `${d} days`}</Link>
            ))}
            <Link href={`?days=${days}${includeDemo ? "" : "&demo=1"}`} className="ml-2 px-2 py-1 text-titanium-400 hover:text-white">{includeDemo ? "Exclude demo" : "Include demo"}</Link>
          </nav>
        }
      />
      {error || !r ? (
        <Notice tone="warning" title="Reports unavailable">{error?.message}</Notice>
      ) : (
        <div className="space-y-6">
          {includeDemo && <Notice>Including demo records. Revenue only reflects recorded payments.</Notice>}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label={`Bookings (${days}d)`} value={r.daily_bookings.reduce((a, d) => a + d.count, 0)} />
            <StatCard label="Revenue (12 months)" value={formatINR(r.monthly_revenue.reduce((a, m) => a + m.paise, 0))} />
            <StatCard label="Repeat customers" value={`${r.retention.rate}%`} hint={`${r.retention.repeat} of ${r.retention.customers} with repairs`} />
            <StatCard label="Stock value (cost)" value={formatINR(r.inventory.value_cost_paise)} hint={`${r.inventory.units} units · ${r.inventory.low_stock} low`} />
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            <Panel title={`Daily bookings, last ${days} days`}>
              <Bars label="Daily bookings" data={r.daily_bookings.map((d) => ({ key: d.day, value: d.count, tick: dayFmt.format(new Date(d.day)) }))} />
            </Panel>
            <Panel title="Monthly revenue (captured payments)">
              <Bars label="Monthly revenue" format={(n) => formatINR(n)} data={r.monthly_revenue.map((m) => ({ key: m.month, value: m.paise, tick: monthFmt.format(new Date(m.month)) }))} />
            </Panel>
            <Panel title={`Repairs by category, last ${days} days`}>
              {r.by_category.length ? (
                <Table className="border-0"><thead><tr><Th>Repair</Th><Th>Jobs</Th><Th>Delivered</Th></tr></thead><tbody>
                  {r.by_category.map((c) => <tr key={c.name}><Td>{c.name}</Td><Td className="tabular">{c.count}</Td><Td className="tabular">{c.completed}</Td></tr>)}
                </tbody></Table>
              ) : <EmptyState title="No repairs in this period" />}
            </Panel>
            <Panel title="Technician performance">
              {r.technicians.length ? (
                <Table className="border-0"><thead><tr><Th>Technician</Th><Th>Active</Th><Th>Completed ({days}d)</Th><Th>Avg turnaround</Th></tr></thead><tbody>
                  {r.technicians.map((t) => <tr key={t.name}><Td>{t.name}</Td><Td className="tabular">{t.active}</Td><Td className="tabular">{t.completed}</Td><Td className="tabular">{t.avg_hours !== null ? `${t.avg_hours} h` : "—"}</Td></tr>)}
                </tbody></Table>
              ) : <EmptyState title="No technicians yet" />}
            </Panel>
            <Panel title="Inventory">
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div><dt className="text-titanium-500">Active parts</dt><dd className="tabular text-xl text-white">{r.inventory.items}</dd></div>
                <div><dt className="text-titanium-500">Units in stock</dt><dd className="tabular text-xl text-white">{r.inventory.units}</dd></div>
                <div><dt className="text-titanium-500">Value at cost</dt><dd className="tabular text-xl text-white">{formatINR(r.inventory.value_cost_paise)}</dd></div>
                <div><dt className="text-titanium-500">Value at selling price</dt><dd className="tabular text-xl text-white">{formatINR(r.inventory.value_retail_paise)}</dd></div>
                <div><dt className="text-titanium-500">Used in repairs ({days}d)</dt><dd className="tabular text-xl text-white">{r.inventory.used_in_range}</dd></div>
                <div><dt className="text-titanium-500">Low stock</dt><dd className="tabular text-xl text-warning">{r.inventory.low_stock}</dd></div>
              </dl>
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}
