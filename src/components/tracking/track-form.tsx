"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form-controls";
import { Notice } from "@/components/ui/misc";
import { TrackingView } from "@/components/tracking/tracking-view";
import type { TrackingResult } from "@/lib/tracking/types";
import type { TimeSlot } from "@/config/business";

export function TrackForm({ slots }: { slots: TimeSlot[] }) {
  const params = useSearchParams();
  const [reference, setReference] = useState(params.get("ref") ?? "");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackingResult | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const res = await fetch("/api/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference, phone }),
        });
        const body = (await res.json()) as { result?: TrackingResult; error?: string };
        if (!res.ok || !body.result) {
          setResult(null);
          setError(body.error ?? "Something went wrong. Please try again.");
          return;
        }
        setResult(body.result);
      } catch {
        setError("Couldn't reach the server. Check your connection and try again.");
      }
    });
  };

  return (
    <div className="space-y-12">
      <form onSubmit={submit} className="grid max-w-3xl gap-5 sm:grid-cols-[1.2fr_1fr_auto] sm:items-end" aria-label="Track a repair">
        <Field id="track-ref" label="Booking or repair reference">
          <Input
            value={reference}
            onChange={(e) => setReference(e.target.value.toUpperCase())}
            placeholder="TGS-2612-ABC234"
            autoComplete="off"
            autoCapitalize="characters"
            required
          />
        </Field>
        <Field id="track-phone" label="Mobile number">
          <Input type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98765 43210" required />
        </Field>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} Track repair
        </Button>
      </form>

      <div aria-live="polite">
        {error && <Notice tone="warning">{error}</Notice>}
        {result && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Button type="button" variant="ghost" size="sm" onClick={() => submit()} disabled={pending}>
                <RefreshCw className={pending ? "animate-spin" : ""} /> Refresh status
              </Button>
            </div>
            {/* Keyed on the last update so a real status change replays the timeline animation. */}
            <TrackingView key={result.last_updated} result={result} slotLabel={(id) => slots.find((s) => s.id === id)?.label ?? id} />
          </div>
        )}
      </div>
    </div>
  );
}
