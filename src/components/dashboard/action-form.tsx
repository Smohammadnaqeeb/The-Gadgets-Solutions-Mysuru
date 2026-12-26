"use client";

import { useRef, useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import type { ActionResult } from "@/lib/admin/action";
import { compressImagesInFormData } from "@/lib/client/image-compress";

/**
 * Form bound to a server action `(fd) => ActionResult`. Shows the result as
 * a toast and optionally resets on success.
 */
export function ActionForm({
  action,
  children,
  submitLabel,
  resetOnSuccess = true,
  className,
  submitVariant = "primary",
  confirm,
}: {
  action: (fd: FormData) => Promise<ActionResult<unknown>>;
  children?: React.ReactNode;
  submitLabel: string;
  resetOnSuccess?: boolean;
  className?: string;
  submitVariant?: ButtonProps["variant"];
  confirm?: string;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();
  return (
    <form
      ref={ref}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const raw = new FormData(e.currentTarget);
        start(async () => {
          const fd = await compressImagesInFormData(raw);
          const res = await action(fd);
          if (res.ok) {
            toast.success(res.message ?? "Saved");
            if (resetOnSuccess) ref.current?.reset();
          } else toast.error(res.message);
        });
      }}
    >
      {children}
      <Button type="submit" variant={submitVariant} disabled={pending} className="mt-4">
        {pending && <Loader2 className="animate-spin" />} {submitLabel}
      </Button>
    </form>
  );
}

/** Single-click server action button. */
export function ActionButton({
  action,
  children,
  confirm,
  ...props
}: Omit<ButtonProps, "onClick" | "action"> & { action: () => Promise<ActionResult<unknown>>; confirm?: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      {...props}
      disabled={pending || props.disabled}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          const res = await action();
          if (res.ok) toast.success(res.message ?? "Done");
          else toast.error(res.message);
        });
      }}
    >
      {pending && <Loader2 className="animate-spin" />} {children}
    </Button>
  );
}
