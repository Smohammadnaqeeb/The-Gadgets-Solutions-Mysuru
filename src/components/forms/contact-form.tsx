"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form-controls";
import { Notice } from "@/components/ui/misc";
import { submitEnquiry } from "@/app/contact/actions";

export function ContactForm() {
  const [state, onSubmit, pending] = useFormAction(submitEnquiry, null);
  const fe = state?.fieldErrors ?? {};

  if (state?.ok) {
    return (
      <div className="rounded-xl border border-success/30 bg-success/[0.06] p-7" role="status">
        <CheckCircle2 aria-hidden className="size-6 text-success" />
        <p className="mt-3 font-medium text-white">{state.message}</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div aria-hidden className="absolute left-[-9999px] h-px w-px overflow-hidden">
        <label>
          Company <input name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <Field id="c-name" label="Your name" error={fe.name}>
        <Input name="name" autoComplete="name" required />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="c-phone" label="Mobile number" error={fe.phone}>
          <Input name="phone" type="tel" inputMode="tel" autoComplete="tel" />
        </Field>
        <Field id="c-email" label="Email" optional error={fe.email}>
          <Input name="email" type="email" autoComplete="email" />
        </Field>
      </div>
      <Field id="c-subject" label="Subject" optional error={fe.subject}>
        <Input name="subject" />
      </Field>
      <Field id="c-message" label="Message" error={fe.message}>
        <Textarea name="message" rows={5} maxLength={4000} required />
      </Field>
      {state && !state.ok && state.message && <Notice tone="warning">{state.message}</Notice>}
      <Button type="submit" size="lg" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Send message
      </Button>
    </form>
  );
}
