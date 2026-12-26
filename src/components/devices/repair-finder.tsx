"use client";

import { useEffect, useMemo, useState } from "react";
import { deviceName } from "@/lib/format";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, ChevronLeft, Smartphone } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ServiceIcon } from "@/components/repairs/service-icon";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect } from "@/components/ui/form-controls";
import { EmptyState, Notice } from "@/components/ui/misc";
import { EstimateResultPanel } from "@/components/devices/estimate-result";
import type { FinderData } from "@/lib/catalog/finder-data";
import { resolveEstimate } from "@/lib/pricing/estimate";
import { cn } from "@/lib/utils";

type Variant = "wizard" | "calculator";

/**
 * Brand → model → problem → option → indicative quote → book.
 * State is mirrored in the URL (?brand=&model=&service=&option=) so links are
 * shareable and the back button works.
 */
export function RepairFinder({ data, variant, disclaimer }: { data: FinderData; variant: Variant; disclaimer: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const initialModel = data.models.find((m) => m.id === params.get("model") || m.slug === params.get("model"));
  const initialBrand =
    data.brands.find((b) => b.slug === params.get("brand") || b.id === params.get("brand")) ??
    (initialModel ? data.brands.find((b) => b.id === initialModel.brandId) : undefined);
  const initialService = data.services.find((s) => s.slug === params.get("service") || s.id === params.get("service"));

  const [brandId, setBrandId] = useState<string | null>(initialBrand?.id ?? null);
  const [modelId, setModelId] = useState<string | null>(initialModel?.id ?? null);
  const [serviceId, setServiceId] = useState<string | null>(initialService?.id ?? null);
  const [optionId, setOptionId] = useState<string | null>(params.get("option"));
  const [query, setQuery] = useState("");
  const reduce = useReducedMotion();

  const brand = data.brands.find((b) => b.id === brandId) ?? null;
  const model = data.models.find((m) => m.id === modelId) ?? null;
  const service = data.services.find((s) => s.id === serviceId) ?? null;

  // Keep URL in sync (replace, so typing doesn't spam history).
  useEffect(() => {
    const sp = new URLSearchParams();
    if (brand) sp.set("brand", brand.slug);
    if (model) sp.set("model", model.id);
    if (service) sp.set("service", service.slug);
    if (optionId) sp.set("option", optionId);
    const next = sp.toString();
    if (next !== params.toString()) router.replace(`${pathname}${next ? `?${next}` : ""}`, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brand, model, service, optionId]);

  const brandModels = useMemo(
    () =>
      data.models
        .filter((m) => m.brandId === brandId)
        .filter((m) => !query || m.name.toLowerCase().includes(query.trim().toLowerCase())),
    [data.models, brandId, query],
  );

  // Only services explicitly configured as available for the model.
  const modelServices = useMemo(() => {
    if (!modelId) return [];
    const offered = new Set(data.availability.filter((a) => a.modelId === modelId && a.isAvailable).map((a) => a.serviceId));
    return data.services.filter((s) => offered.has(s.id));
  }, [data, modelId]);

  const result = useMemo(() => {
    if (!modelId || !service) return null;
    const avail = data.availability.find((a) => a.modelId === modelId && a.serviceId === service.id);
    return resolveEstimate({
      modelId,
      serviceId: service.id,
      rows: data.prices,
      availability: avail ? { is_available: avail.isAvailable, availability_note: avail.note } : null,
      requiresInspection: service.requiresInspection,
    });
  }, [data, modelId, service]);

  const chooseBrand = (id: string | null) => {
    setBrandId(id);
    setModelId(null);
    setOptionId(null);
    setQuery("");
  };
  const chooseModel = (id: string | null) => {
    setModelId(id);
    setOptionId(null);
    if (id && serviceId) {
      const ok = data.availability.some((a) => a.modelId === id && a.serviceId === serviceId && a.isAvailable);
      if (!ok) setServiceId(null);
    }
  };
  const chooseService = (id: string | null) => {
    setServiceId(id);
    setOptionId(null);
  };

  if (!data.ok && !data.brands.length) {
    return (
      <Notice tone="warning" title="The catalogue is temporarily unavailable">
        Please try again shortly, or <Link href="/contact" className="underline">contact the shop</Link>.
      </Notice>
    );
  }

  const deviceLabel = model && brand ? deviceName(brand.name, model.name) : "";
  const bookHref =
    model && service ? `/booking?model=${model.id}&service=${service.slug}` : model ? `/booking?model=${model.id}` : "/booking";

  const resultPanel =
    result && model && service ? (
      <EstimateResultPanel
        result={result}
        selectedOptionId={optionId}
        onSelectOption={setOptionId}
        bookHref={bookHref}
        disclaimer={disclaimer}
        deviceLabel={deviceLabel}
        serviceName={service.name}
      />
    ) : null;

  // ------------------------------------------------------------------ calculator
  if (variant === "calculator") {
    return (
      <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr]">
        <form className="space-y-5" onSubmit={(e) => e.preventDefault()} aria-label="Price estimate">
          <Field id="est-brand" label="Brand">
            <NativeSelect value={brandId ?? ""} onChange={(e) => chooseBrand(e.target.value || null)}>
              <option value="">Select a brand</option>
              {data.brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id="est-model" label="Model">
            <NativeSelect value={modelId ?? ""} onChange={(e) => chooseModel(e.target.value || null)} disabled={!brandId}>
              <option value="">{brandId ? "Select a model" : "Choose a brand first"}</option>
              {data.models
                .filter((m) => m.brandId === brandId)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </NativeSelect>
          </Field>
          <Field id="est-service" label="Problem">
            <NativeSelect value={serviceId ?? ""} onChange={(e) => chooseService(e.target.value || null)} disabled={!modelId}>
              <option value="">{modelId ? "Select the repair" : "Choose a model first"}</option>
              {modelServices.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {modelId && !modelServices.length && (
            <p className="text-sm text-titanium-400">No repairs are configured for this model yet. You can still book an inspection.</p>
          )}
          <p className="text-sm text-titanium-500">
            Phone not listed?{" "}
            <Link href="/booking" className="text-electric-400 hover:underline">
              Book and describe it
            </Link>
          </p>
        </form>
        <div aria-live="polite">
          {resultPanel ?? (
            <EmptyState title="Your estimate appears here">
              Choose a brand, model and problem to see the indicative price, repair time and warranty.
            </EmptyState>
          )}
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------ wizard
  const step = !brand ? 1 : !model ? 2 : !service ? 3 : 4;
  const steps = ["Brand", "Model", "Problem", "Estimate"];

  return (
    <div>
      <ol className="mb-10 flex flex-wrap gap-x-6 gap-y-2 text-sm" aria-label="Progress">
        {steps.map((label, i) => (
          <li key={label} aria-current={step === i + 1 ? "step" : undefined} className={cn("flex items-center gap-2", step >= i + 1 ? "text-white" : "text-titanium-500")}>
            <span className={cn("tabular flex size-6 items-center justify-center rounded-full border text-xs", step > i + 1 ? "border-electric-500 bg-electric-500 text-white" : step === i + 1 ? "border-white" : "border-graphite-600")}>
              {i + 1}
            </span>
            {label}
            {i === 0 && brand && <span className="text-titanium-400">: {brand.name}</span>}
            {i === 1 && model && <span className="text-titanium-400">: {model.name}</span>}
            {i === 2 && service && <span className="text-titanium-400">: {service.name}</span>}
          </li>
        ))}
      </ol>

      {step > 1 && (
        <Button
          variant="ghost"
          size="sm"
          className="mb-6 -ml-3"
          onClick={() => (step === 2 ? chooseBrand(null) : step === 3 ? chooseModel(null) : chooseService(null))}
        >
          <ChevronLeft /> Back
        </Button>
      )}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        >
      {step === 1 && (
        <section aria-labelledby="pick-brand">
          <h2 id="pick-brand" className="type-wide text-h3 font-semibold text-white">Which brand is your phone?</h2>
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {data.brands.map((b) => (
              <li key={b.id}>
                <button
                  type="button"
                  onClick={() => chooseBrand(b.id)}
                  className="card-interactive type-wide flex h-24 w-full items-end rounded-xl border border-graphite-700 bg-graphite-950 p-4 text-left text-lg font-medium text-titanium-200 hover:text-white"
                >
                  {b.name}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {step === 2 && brand && (
        <section aria-labelledby="pick-model">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <h2 id="pick-model" className="type-wide text-h3 font-semibold text-white">Which {brand.name.replace(/ iPhone$/, "")} model?</h2>
            <div className="relative w-full sm:w-72">
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-titanium-500" />
              <Input
                type="search"
                placeholder="Search models"
                aria-label="Search models"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
          {brandModels.length ? (
            <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {brandModels.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => chooseModel(m.id)}
                    className="card-interactive group flex w-full items-center gap-4 rounded-xl border border-graphite-700 bg-graphite-950 p-4 text-left"
                  >
                    <Smartphone aria-hidden className="size-8 shrink-0 text-titanium-500 transition-colors group-hover:text-electric-300" strokeWidth={1.2} />
                    <span>
                      <span className="block font-medium text-white">{m.name}</span>
                      {m.releaseYear && <span className="text-xs text-titanium-500">{m.releaseYear}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No matching models" className="mt-6">
              Try a different search, or book and describe your phone in the form.
            </EmptyState>
          )}
          <p className="mt-6 text-sm text-titanium-500">
            Not listed?{" "}
            <Link href="/booking" className="text-electric-400 hover:underline">
              Book and tell us your model
            </Link>
          </p>
        </section>
      )}

      {step === 3 && model && (
        <section aria-labelledby="pick-problem">
          <h2 id="pick-problem" className="type-wide text-h3 font-semibold text-white">What needs fixing?</h2>
          {modelServices.length ? (
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {modelServices.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => chooseService(s.id)}
                    className="card-interactive group flex h-full w-full gap-4 rounded-xl border border-graphite-700 bg-graphite-950 p-5 text-left"
                  >
                    <ServiceIcon name={s.icon} size="sm" />
                    <span>
                    <span className="block font-medium text-white">{s.name}</span>
                    <span className="mt-1 block text-sm leading-relaxed text-titanium-400">{s.shortDescription}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No repairs configured for this model yet" className="mt-6" action={<Button asChild><Link href={bookHref}>Book an inspection</Link></Button>}>
              The shop can still take a look and give you a quotation.
            </EmptyState>
          )}
        </section>
      )}

      {step === 4 && <div className="max-w-2xl">{resultPanel}</div>}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
