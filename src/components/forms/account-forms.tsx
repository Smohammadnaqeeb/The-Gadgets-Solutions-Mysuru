"use client";

import { useTransition } from "react";
import { useFormAction } from "@/hooks/use-form-action";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form-controls";
import { Notice } from "@/components/ui/misc";
import { linkGuestBooking, respondToQuotation, updateProfile } from "@/app/account/actions";

export function QuotationResponse({ quotationId }: { quotationId: string }) {
  const [pending, start] = useTransition();
  const respond = (approve: boolean) =>
    start(async () => {
      const res = await respondToQuotation(quotationId, approve);
      if (res?.ok) toast.success(res.message);
      else toast.error(res?.message ?? "Something went wrong.");
    });
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="accent" disabled={pending} onClick={() => respond(true)}>
        {pending && <Loader2 className="animate-spin" />} Approve quotation
      </Button>
      <Button size="sm" variant="outline" disabled={pending} onClick={() => respond(false)}>
        Decline
      </Button>
    </div>
  );
}

export function LinkBookingForm() {
  const [state, onSubmit, pending] = useFormAction(linkGuestBooking, null);
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <Field id="link-ref" label="Booking reference" error={fe.reference}>
        <Input name="reference" placeholder="TGS-2612-ABC234" autoCapitalize="characters" />
      </Field>
      <Field id="link-phone" label="Mobile used for booking" error={fe.phone}>
        <Input name="phone" type="tel" inputMode="tel" />
      </Field>
      <Button type="submit" variant="outline" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Link booking
      </Button>
      {state?.message && (
        <div className="sm:col-span-3">
          {state.ok ? <p role="status" className="text-sm text-success">{state.message}</p> : <Notice tone="warning">{state.message}</Notice>}
        </div>
      )}
    </form>
  );
}

export function ProfileForm({ fullName, phone }: { fullName: string; phone: string }) {
  const [state, onSubmit, pending] = useFormAction(updateProfile, null);
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={onSubmit} className="max-w-lg space-y-5">
      <Field id="p-name" label="Your name" error={fe.fullName}>
        <Input name="fullName" defaultValue={fullName} autoComplete="name" />
      </Field>
      <Field id="p-phone" label="Mobile number" hint="Phone verification by SMS isn't available yet." error={fe.phone}>
        <Input name="phone" type="tel" defaultValue={phone} autoComplete="tel" />
      </Field>
      {state?.message && (state.ok ? <p role="status" className="text-sm text-success">{state.message}</p> : <Notice tone="warning">{state.message}</Notice>)}
      <Button type="submit" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Save profile
      </Button>
    </form>
  );
}
