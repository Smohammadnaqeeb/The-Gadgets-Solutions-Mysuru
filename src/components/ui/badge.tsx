import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5 whitespace-nowrap",
  {
    variants: {
      tone: {
        neutral: "border-graphite-600 bg-graphite-850 text-titanium-300",
        electric: "border-electric-500/40 bg-electric-500/10 text-electric-300",
        success: "border-success/40 bg-success/10 text-success",
        warning: "border-warning/40 bg-warning/10 text-warning",
        danger: "border-danger/40 bg-danger/10 text-danger",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export function Badge({
  className,
  tone,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

/** Marks a value that comes from demo seed data — never real business data. */
export function DemoBadge({ className, label = "Demo" }: { className?: string; label?: string }) {
  return (
    <Badge tone="warning" className={cn("px-2 text-[0.6875rem]", className)} title="Demonstration data — not the shop's real information">
      {label}
    </Badge>
  );
}
