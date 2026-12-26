import Link from "next/link";
import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AdminHeader, BookingStatusBadge, Panel, RepairStatusBadge, StatCard } from "@/components/dashboard/ui";
import { EmptyState, Notice } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatDateTime, formatINR } from "@/lib/format";
import { getBusinessSettings } from "@/lib/business/settings";

export const metadata = { title: "Overview" };

type Stats = {
  bookings_total: number;
  bookings_pending: number;
  bookings_today: number;
  repairs_active: number;
  repairs_ready: number;
  repairs_completed: number;
  repairs_cancelled: number;
  customers_total: number;
  revenue_month_paise: number;
  revenue_total_paise: number;
  outstanding_paise: number;
  low_stock: number;
  new_enquiries: number;
  popular_services: { name: string; count: number }[];
  recent_activity: { table_name: string; action: string; record_id: string; created_at: string; actor: string | null }[];
};

const ACTIVITY: Record<string, string> = { bookings: "Booking", repair_jobs: "Repair", quotations: "Quotation", invoices: "Invoice", payments: "Payment", warranties: "Warranty" };
const VERB: Record<string, string> = { INSERT: "created", UPDATE: "updated", DELETE: "deleted" };

type Props = { searchParams: Promise<{ demo?: string }> };

export default async function AdminOverview({ searchParams }: Props) {
  const [user, sp, settings] = await Promise.all([requireStaff(), searchParams, getBusinessSettings()]);
  const supabase = await createClient();
  const includeDemo = sp.demo !== "0";

  if (user.role === "technician") {
    const { data: jobs } = await supabase
      .from("repair_jobs")
      .select("id, reference, status, expected_completion_date, device_label, phone_models(name), repair_services(name)")
      .not("status", "in", "(delivered,cancelled)")
      .order("expected_completion_date", { ascending: true, nullsFirst: false });
    return (
      <>
        <AdminHeader title="Your repairs" description="Jobs assigned to you." />
        {jobs?.length ? (
          <ul className="divide-y divide-graphite-800 rounded-xl border border-graphite-800">
            {jobs.map((j) => (
              <li key={j.id}>
                <Link href={`/admin/repairs/${j.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-graphite-950">
                  <span>
                    <span className="text-white">{(j.phone_models as { name: string } | null)?.name ?? j.device_label}</span>
                    <span className="ml-2 text-sm text-titanium-500">{j.reference}</span>
                  </span>
                  <span className="flex items-center gap-3 text-sm text-titanium-400">
                    {j.expected_completion_date && `Due ${formatDate(j.expected_completion_date)}`}
                    <RepairStatusBadge status={j.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No active repairs assigned to you" />
        )}
      </>
    );
  }

  const [{ data: statsData, error }, { data: recentBookings }, { data: lowStock }] = await Promise.all([
    supabase.rpc("dashboard_stats", { p_include_demo: includeDemo }),
    supabase
      .from("bookings")
      .select("id, reference, contact_name, status, preferred_date, created_at, is_demo, device_label, phone_models(name), repair_services(name)")
      .order("created_at", { ascending: false })
      .limit(8),
    supabase.from("inventory_low_stock").select("id, name, quantity, min_stock").limit(6),
  ]);
  const s = statsData as Stats | null;

  return (
    <>
      <AdminHeader
        title="Overview"
        description="Live figures from bookings, repairs, payments and inventory."
        actions={
          settings.demoMode ? (
            <Link href={includeDemo ? "/admin?demo=0" : "/admin"} className="text-sm text-titanium-400 hover:text-white">
              {includeDemo ? "Hide demo records" : "Include demo records"}
            </Link>
          ) : null
        }
      />
      {error || !s ? (
        <Notice tone="warning" title="Statistics unavailable">{error?.message ?? "No data returned."}</Notice>
      ) : (
        <>
          {includeDemo && settings.demoMode && (
            <Notice className="mb-6">Figures include seeded demo records. Revenue only counts captured payments, so it is zero until real payments are recorded.</Notice>
          )}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Pending bookings" value={s.bookings_pending} hint={`${s.bookings_today} new today`} href="/admin/bookings?status=pending" />
            <StatCard label="Active repairs" value={s.repairs_active} hint={`${s.repairs_ready} ready for pickup`} href="/admin/repairs" />
            <StatCard label="Revenue this month" value={formatINR(s.revenue_month_paise)} hint={`${formatINR(s.revenue_total_paise)} all time`} href="/admin/reports" />
            <StatCard label="Outstanding" value={formatINR(s.outstanding_paise)} hint="Issued, unpaid invoices" />
            <StatCard label="Total bookings" value={s.bookings_total} />
            <StatCard label="Completed repairs" value={s.repairs_completed} />
            <StatCard label="Cancelled" value={s.repairs_cancelled} hint="Bookings and repairs" />
            <StatCard label="Customers" value={s.customers_total} href="/admin/customers" />
          </div>

          <div className="mt-8 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
            <Panel title="Latest bookings" actions={<Link href="/admin/bookings" className="text-sm text-electric-400 hover:underline">All bookings</Link>}>
              {recentBookings?.length ? (
                <ul className="-my-2 divide-y divide-graphite-850">
                  {recentBookings.map((b) => (
                    <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                      <span>
                        <Link href={`/admin/bookings/${b.id}`} className="text-white hover:text-electric-300">{b.contact_name}</Link>
                        <span className="ml-2 text-titanium-500">
                          {(b.phone_models as { name: string } | null)?.name ?? b.device_label}, {(b.repair_services as { name: string } | null)?.name ?? "Inspection"}
                        </span>
                        {b.is_demo && <Badge tone="warning" className="ml-2">Demo</Badge>}
                      </span>
                      <span className="flex items-center gap-3 text-titanium-500">
                        {formatDate(b.preferred_date)} <BookingStatusBadge status={b.status} />
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="No bookings yet" />
              )}
            </Panel>

            <div className="space-y-6">
              <Panel title="Popular repairs">
                {s.popular_services.length ? (
                  <ul className="space-y-3">
                    {s.popular_services.map((p) => {
                      const max = s.popular_services[0].count;
                      return (
                        <li key={p.name} className="text-sm">
                          <div className="flex justify-between text-titanium-300">
                            <span>{p.name}</span>
                            <span className="tabular">{p.count}</span>
                          </div>
                          <div className="mt-1 h-1.5 rounded-full bg-graphite-800">
                            <div className="h-full rounded-full bg-electric-500" style={{ width: `${(p.count / max) * 100}%` }} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-sm text-titanium-500">No bookings with a selected repair yet.</p>
                )}
              </Panel>
              <Panel title="Needs attention">
                <ul className="space-y-2 text-sm">
                  <li className="flex justify-between"><Link href="/admin/enquiries" className="text-titanium-300 hover:text-white">New enquiries</Link><span className="tabular text-white">{s.new_enquiries}</span></li>
                  <li className="flex justify-between"><Link href="/admin/inventory?low=1" className="text-titanium-300 hover:text-white">Low-stock parts</Link><span className={`tabular ${s.low_stock ? "text-warning" : "text-white"}`}>{s.low_stock}</span></li>
                </ul>
                {lowStock && lowStock.length > 0 && (
                  <ul className="mt-4 space-y-1 border-t border-graphite-800 pt-3 text-xs text-titanium-400">
                    {lowStock.map((i) => (
                      <li key={i.id} className="flex justify-between"><span>{i.name}</span><span className="tabular text-warning">{i.quantity} / min {i.min_stock}</span></li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          </div>

          <Panel title="Recent activity" className="mt-6">
            {s.recent_activity.length ? (
              <ul className="space-y-2 text-sm">
                {s.recent_activity.map((a, i) => (
                  <li key={i} className="flex flex-wrap justify-between gap-2 text-titanium-300">
                    <span>
                      {ACTIVITY[a.table_name] ?? a.table_name} {VERB[a.action]} {a.actor ? <span className="text-titanium-500">by {a.actor}</span> : <span className="text-titanium-500">by the system</span>}
                    </span>
                    <span className="text-titanium-500">{formatDateTime(a.created_at)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-titanium-500">No activity yet.</p>
            )}
          </Panel>
        </>
      )}
    </>
  );
}
