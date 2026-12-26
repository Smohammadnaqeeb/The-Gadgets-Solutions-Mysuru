"use client";

import { useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2, ShieldCheck, ShieldX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input } from "@/components/ui/form-controls";
import { Notice } from "@/components/ui/misc";
import { formatDate, deviceName } from "@/lib/format";

type Warranty = {
  reference: string;
  status: "active" | "claimed" | "void" | "expired";
  start_date: string;
  end_date: string;
  coverage: string;
  terms: string;
  device: string | null;
  service: string | null;
};

export function WarrantyCheck() {
  const params = useSearchParams();
  const [reference, setReference] = useState(params.get("ref") ?? "");
  const [result, setResult] = useState<Warranty | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await fetch("/api/warranty", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reference }) });
      const body = (await res.json().catch(() => ({}))) as { result?: Warranty; error?: string };
      if (!res.ok || !body.result) {
        setResult(null);
        setError(body.error ?? "Something went wrong.");
        return;
      }
      setResult(body.result);
    });
  };

  const valid = result?.status === "active";
  return (
    <div className="space-y-10">
      <form onSubmit={submit} className="flex max-w-xl flex-col gap-4 sm:flex-row sm:items-end">
        <Field id="w-ref" label="Warranty reference" className="flex-1">
          <Input value={reference} onChange={(e) => setReference(e.target.value.toUpperCase())} placeholder="WR-2026-00001" required />
        </Field>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />} Check warranty
        </Button>
      </form>
      <div aria-live="polite">
        {error && <Notice tone="warning">{error}</Notice>}
        {result && (
          <div className="max-w-2xl rounded-xl border border-graphite-800 bg-graphite-950 p-7">
            <div className="flex items-center gap-3">
              {valid ? <ShieldCheck className="size-7 text-success" aria-hidden /> : <ShieldX className="size-7 text-warning" aria-hidden />}
              <p className="type-wide text-h3 font-semibold text-white">{valid ? "Warranty active" : "Warranty not active"}</p>
              <Badge tone={valid ? "success" : "warning"}>{result.status}</Badge>
            </div>
            <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
              <div><dt className="text-titanium-500">Reference</dt><dd className="mt-0.5 text-titanium-200">{result.reference}</dd></div>
              <div><dt className="text-titanium-500">Phone</dt><dd className="mt-0.5 text-titanium-200">{result.device ? deviceName(result.device) : "—"}</dd></div>
              <div><dt className="text-titanium-500">Repair</dt><dd className="mt-0.5 text-titanium-200">{result.service ?? "—"}</dd></div>
              <div><dt className="text-titanium-500">Valid</dt><dd className="mt-0.5 text-titanium-200">{formatDate(result.start_date)} to {formatDate(result.end_date)}</dd></div>
            </dl>
            <p className="mt-6 text-sm text-titanium-300"><span className="text-titanium-500">Coverage: </span>{result.coverage}</p>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-titanium-400">{result.terms}</p>
          </div>
        )}
      </div>
    </div>
  );
}
