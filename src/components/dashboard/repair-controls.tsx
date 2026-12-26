"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, NativeSelect } from "@/components/ui/form-controls";
import type { ActionResult } from "@/lib/admin/action";

function useRun() {
  const [pending, start] = useTransition();
  const run = (p: () => Promise<ActionResult<unknown>>) =>
    start(async () => {
      const r = await p();
      if (r.ok) toast.success(r.message ?? "Saved");
      else toast.error(r.message);
    });
  return { pending, run };
}

export function TechnicianSelect({ action, technicians, current }: { action: (id: string | null) => Promise<ActionResult>; technicians: { id: string; display_name: string }[]; current: string }) {
  const { pending, run } = useRun();
  return (
    <div className="flex items-center gap-2">
      <NativeSelect aria-label="Technician" defaultValue={current} disabled={pending} onChange={(e) => run(() => action(e.target.value || null))}>
        <option value="">Unassigned</option>
        {technicians.map((t) => <option key={t.id} value={t.id}>{t.display_name}</option>)}
      </NativeSelect>
      {pending && <Loader2 className="size-4 animate-spin text-titanium-400" />}
    </div>
  );
}

export function QuotationSender({ action }: { action: (days: number) => Promise<ActionResult> }) {
  const { pending, run } = useRun();
  const [days, setDays] = useState(7);
  return (
    <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-graphite-800 pt-4">
      <div>
        <Label htmlFor="valid">Valid for (days)</Label>
        <Input id="valid" type="number" min={1} max={60} value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-28" />
      </div>
      <Button variant="accent" disabled={pending} onClick={() => run(() => action(days))}>
        {pending && <Loader2 className="animate-spin" />} Send to customer
      </Button>
    </div>
  );
}

export function QuotationResponder({ action }: { action: (approve: boolean, channel: string) => Promise<ActionResult> }) {
  const { pending, run } = useRun();
  const [channel, setChannel] = useState("phone");
  return (
    <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-graphite-800 pt-4">
      <div>
        <Label htmlFor="channel">Customer responded by</Label>
        <NativeSelect id="channel" value={channel} onChange={(e) => setChannel(e.target.value)} className="w-40">
          <option value="phone">Phone</option>
          <option value="in_person">In person</option>
          <option value="whatsapp">WhatsApp</option>
        </NativeSelect>
      </div>
      <Button disabled={pending} onClick={() => run(() => action(true, channel))}>Record approval</Button>
      <Button variant="ghost" disabled={pending} onClick={() => run(() => action(false, channel))}>Record rejection</Button>
    </div>
  );
}

export function WarrantyStatusControl({ action, current }: { action: (status: "active" | "claimed" | "void", note: string) => Promise<ActionResult>; current: string }) {
  const { pending, run } = useRun();
  const [status, setStatus] = useState(current === "expired" ? "active" : current);
  const [note, setNote] = useState("");
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      <NativeSelect aria-label="Warranty status" value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-32">
        <option value="active">Active</option>
        <option value="claimed">Claimed</option>
        <option value="void">Void</option>
      </NativeSelect>
      <Input aria-label="Status note" placeholder="Note" value={note} onChange={(e) => setNote(e.target.value)} className="h-9 flex-1" />
      <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => action(status as "active" | "claimed" | "void", note))}>Update</Button>
    </div>
  );
}
