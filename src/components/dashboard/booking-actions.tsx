"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, NativeSelect } from "@/components/ui/form-controls";
import { convertToRepair, setBookingStatus } from "@/app/admin/bookings/actions";

export function BookingActions({ bookingId, status, technicians }: { bookingId: string; status: string; technicians: { id: string; display_name: string }[] }) {
  const [pending, start] = useTransition();
  const [tech, setTech] = useState("");
  const [reason, setReason] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);

  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) =>
    start(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.message ?? "Saved");
      else toast.error(res.message ?? "Failed");
    });

  if (status === "converted" || status === "cancelled" || status === "no_show") {
    return <p className="text-sm text-titanium-400">No further actions for this booking.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Label htmlFor="tech">Check in and start repair</Label>
        <div className="flex flex-wrap gap-2">
          <NativeSelect id="tech" value={tech} onChange={(e) => setTech(e.target.value)} className="w-56">
            <option value="">Assign technician later</option>
            {technicians.map((t) => (
              <option key={t.id} value={t.id}>{t.display_name}</option>
            ))}
          </NativeSelect>
          <Button variant="accent" disabled={pending} onClick={() => run(() => convertToRepair(bookingId, tech || null))}>
            {pending && <Loader2 className="animate-spin" />} Create repair job
          </Button>
        </div>
        <p className="text-xs text-titanium-500">Creates a repair job with the same reference so the customer&apos;s tracking link keeps working.</p>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-graphite-800 pt-5">
        {status === "pending" && (
          <Button variant="outline" disabled={pending} onClick={() => run(() => setBookingStatus(bookingId, "confirmed"))}>Confirm booking</Button>
        )}
        <Button variant="ghost" disabled={pending} onClick={() => run(() => setBookingStatus(bookingId, "no_show"))}>Mark no-show</Button>
        {!confirmCancel ? (
          <Button variant="danger" disabled={pending} onClick={() => setConfirmCancel(true)}>Cancel booking</Button>
        ) : (
          <div className="flex w-full flex-wrap items-end gap-2">
            <div className="flex-1">
              <Label htmlFor="reason">Reason (internal)</Label>
              <Input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
            </div>
            <Button variant="danger" disabled={pending} onClick={() => run(() => setBookingStatus(bookingId, "cancelled", reason))}>Confirm cancellation</Button>
            <Button variant="ghost" onClick={() => setConfirmCancel(false)}>Keep booking</Button>
          </div>
        )}
      </div>
    </div>
  );
}
