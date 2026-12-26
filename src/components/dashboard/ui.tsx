import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { REPAIR_STAGES } from "@/lib/tracking/types";
import { cn } from "@/lib/utils";

export function AdminHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="type-wide text-h2 font-semibold text-white">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-titanium-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-xl border border-graphite-800", className)}>
      <table className="w-full min-w-[640px] text-left text-sm">{children}</table>
    </div>
  );
}
export const Th = ({ children, className }: { children?: React.ReactNode; className?: string }) => (
  <th scope="col" className={cn("border-b border-graphite-800 bg-graphite-950 px-4 py-3 font-medium text-titanium-400", className)}>
    {children}
  </th>
);
export const Td = ({ children, className }: { children?: React.ReactNode; className?: string }) => (
  <td className={cn("border-b border-graphite-850 px-4 py-3 align-top text-titanium-200", className)}>{children}</td>
);

const REPAIR_LABEL = Object.fromEntries(REPAIR_STAGES.map((s) => [s.status, s.label])) as Record<string, string>;

export function RepairStatusBadge({ status }: { status: string }) {
  const tone = status === "ready_for_pickup" || status === "delivered" ? "success" : status === "cancelled" ? "danger" : status === "awaiting_approval" || status === "quotation_sent" ? "warning" : "electric";
  return <Badge tone={tone}>{status === "cancelled" ? "Cancelled" : (REPAIR_LABEL[status] ?? status)}</Badge>;
}

export function BookingStatusBadge({ status }: { status: string }) {
  const map: Record<string, ["neutral" | "electric" | "success" | "warning" | "danger", string]> = {
    pending: ["warning", "Pending"],
    confirmed: ["electric", "Confirmed"],
    converted: ["success", "Checked in"],
    cancelled: ["danger", "Cancelled"],
    no_show: ["neutral", "No show"],
  };
  const [tone, label] = map[status] ?? ["neutral", status];
  return <Badge tone={tone}>{label}</Badge>;
}

export function StatCard({ label, value, hint, href }: { label: string; value: React.ReactNode; hint?: string; href?: string }) {
  const body = (
    <>
      <p className="text-sm text-titanium-500">{label}</p>
      <p className="type-wide tabular mt-2 text-3xl font-semibold text-white">{value}</p>
      {hint && <p className="mt-1 text-xs text-titanium-500">{hint}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="block rounded-xl border border-graphite-800 bg-graphite-950 p-5 transition-colors hover:border-graphite-600">
      {body}
    </Link>
  ) : (
    <div className="rounded-xl border border-graphite-800 bg-graphite-950 p-5">{body}</div>
  );
}

export function Panel({ title, children, actions, className }: { title: string; children: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-graphite-800", className)}>
      <div className="flex items-center justify-between gap-3 border-b border-graphite-800 px-5 py-3.5">
        <h2 className="font-medium text-white">{title}</h2>
        {actions}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

/** Small helper for <select> filters that submit via GET. */
export function FilterBar({ children }: { children: React.ReactNode }) {
  return <form className="mb-6 flex flex-wrap items-end gap-3">{children}</form>;
}
