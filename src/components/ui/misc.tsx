import * as React from "react";
import { AlertTriangle, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-graphite-800", className)} {...props} />;
}

/** Honest status/notice block (info, warning, unavailable). */
export function Notice({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: "info" | "warning";
  title?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const Icon = tone === "warning" ? AlertTriangle : Info;
  return (
    <div
      role={tone === "warning" ? "alert" : "note"}
      className={cn(
        "flex gap-3 rounded-lg border p-4 text-sm leading-relaxed",
        tone === "warning" ? "border-warning/35 bg-warning/[0.06] text-titanium-200" : "border-graphite-700 bg-graphite-900 text-titanium-300",
        className,
      )}
    >
      <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", tone === "warning" ? "text-warning" : "text-titanium-400")} />
      <div>
        {title && <p className="mb-0.5 font-medium text-white">{title}</p>}
        {children}
      </div>
    </div>
  );
}

/** Empty state that points to the next action. */
export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-lg border border-dashed border-graphite-700 px-6 py-10", className)}>
      <p className="font-medium text-white">{title}</p>
      {children && <div className="prose-page mt-1.5 text-sm leading-relaxed text-titanium-400">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function SectionHeading({
  title,
  intro,
  className,
  as: Tag = "h2",
  id,
}: {
  title: React.ReactNode;
  intro?: React.ReactNode;
  className?: string;
  as?: "h1" | "h2";
  id?: string;
}) {
  return (
    <div className={cn("max-w-3xl", className)}>
      <Tag id={id} className={cn("type-wide font-semibold text-white", Tag === "h1" ? "text-h1" : "text-h2")}>
        {title}
      </Tag>
      {intro && <p className="prose-page mt-4 text-lg leading-relaxed text-titanium-400">{intro}</p>}
    </div>
  );
}
