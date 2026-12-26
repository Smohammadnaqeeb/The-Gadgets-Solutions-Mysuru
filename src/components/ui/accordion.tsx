"use client";

import * as React from "react";
import { Accordion as A } from "radix-ui";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export const Accordion = A.Root;

export function AccordionItem({ className, ...props }: React.ComponentProps<typeof A.Item>) {
  return <A.Item className={cn("border-b border-graphite-700", className)} {...props} />;
}

export function AccordionTrigger({ className, children, ...props }: React.ComponentProps<typeof A.Trigger>) {
  return (
    <A.Header className="flex">
      <A.Trigger
        className={cn(
          "group flex flex-1 items-start justify-between gap-6 py-5 text-left text-[1.0625rem] font-medium text-white transition-colors hover:text-titanium-200",
          className,
        )}
        {...props}
      >
        {children}
        <Plus
          aria-hidden
          className="mt-1 size-4 shrink-0 text-titanium-400 transition-transform duration-300 group-data-[state=open]:rotate-45"
        />
      </A.Trigger>
    </A.Header>
  );
}

export function AccordionContent({ className, children, ...props }: React.ComponentProps<typeof A.Content>) {
  return (
    <A.Content
      className="overflow-hidden text-titanium-300 data-[state=closed]:animate-[accordion-up_200ms_ease-out] data-[state=open]:animate-[accordion-down_240ms_var(--ease-out-expo)]"
      {...props}
    >
      <div className={cn("prose-page pb-6 leading-relaxed", className)}>{children}</div>
    </A.Content>
  );
}
