"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2, ChevronLeft, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DemoBadge } from "@/components/ui/badge";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/form-controls";
import { Notice } from "@/components/ui/misc";
import { bookingSchema, type BookingInput } from "@/lib/validations/booking";
import { createBooking } from "@/app/booking/actions";
import type { FinderData } from "@/lib/catalog/finder-data";
import type { TimeSlot } from "@/config/business";
import { resolveEstimate } from "@/lib/pricing/estimate";
import { formatDate, formatPriceRange, todayIST, deviceName } from "@/lib/format";
import { cn } from "@/lib/utils";

type Prefill = {
  modelId?: string;
  serviceSlug?: string;
  optionId?: string;
  fullName?: string;
  email?: string;
  phone?: string;
};

const STEPS: { title: string; fields: FieldPath<BookingInput>[] }[] = [
  { title: "Your phone", fields: ["brandId", "modelId", "deviceLabel", "serviceId", "repairOptionId"] },
  { title: "The problem", fields: ["issueDescription", "serviceMethod", "pickupAddress"] },
  { title: "Date and time", fields: ["preferredDate", "preferredSlot"] },
  { title: "Your details", fields: ["fullName", "phone", "email", "notes", "whatsappConsent", "contactConsent"] },
  { title: "Review", fields: [] },
];

export function BookingForm({
  data,
  slots,
  maxAdvanceDays,
  pickupEnabled,
  whatsappEnabled,
  disclaimer,
  prefill,
}: {
  data: FinderData;
  slots: TimeSlot[];
  maxAdvanceDays: number;
  pickupEnabled: boolean;
  whatsappEnabled: boolean;
  disclaimer: string;
  prefill: Prefill;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const reduce = useReducedMotion();
  const stepRef = useRef<HTMLDivElement>(null);
  /** Re-trigger the "check these fields" shake without remounting (keeps focus on the first error). */
  const shake = () => {
    const el = stepRef.current;
    if (!el || reduce) return;
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
  };
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [notListed, setNotListed] = useState(false);

  const initialModel = data.models.find((m) => m.id === prefill.modelId);
  const initialService = data.services.find((s) => s.slug === prefill.serviceSlug);

  const form = useForm<BookingInput>({
    resolver: zodResolver(bookingSchema),
    mode: "onTouched",
    defaultValues: {
      // One key per form instance: retries/double-clicks replay, never duplicate.
      idempotencyKey: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : undefined,
      brandId: initialModel?.brandId ?? "",
      modelId: initialModel?.id ?? "",
      deviceLabel: "",
      serviceId: initialService?.id ?? "",
      repairOptionId: prefill.optionId ?? "",
      issueDescription: "",
      preferredDate: "",
      preferredSlot: "",
      serviceMethod: "in_store",
      pickupAddress: "",
      fullName: prefill.fullName ?? "",
      phone: prefill.phone ?? "",
      email: prefill.email ?? "",
      notes: "",
      whatsappConsent: false,
      contactConsent: undefined as unknown as true,
      company: "",
    },
  });
  const { register, setValue, trigger, handleSubmit, formState, control, setError } = form;

  // Once a field shows an error, re-check it on every change so the message
  // clears as soon as it's fixed. (With "onTouched" alone it would clear on
  // blur, i.e. while the customer taps Continue: the layout jumps under the
  // finger and the tap is lost on touch screens.)
  useEffect(
    () =>
      form.subscribe({
        formState: { values: true },
        callback: ({ name }) => {
          const field = name as FieldPath<BookingInput> | undefined;
          if (field && form.getFieldState(field).error) void form.trigger(field);
        },
      }),
    [form],
  );
  const errors = formState.errors;
  const values = useWatch({ control });

  const models = data.models.filter((m) => m.brandId === values.brandId);
  const offered = useMemo(() => {
    if (!values.modelId) return data.services;
    const ids = new Set(data.availability.filter((a) => a.modelId === values.modelId && a.isAvailable).map((a) => a.serviceId));
    return data.services.filter((s) => ids.has(s.id));
  }, [data, values.modelId]);
  const service = data.services.find((s) => s.id === values.serviceId);
  const model = data.models.find((m) => m.id === values.modelId);
  const brand = data.brands.find((b) => b.id === values.brandId);

  const estimate =
    values.modelId && service
      ? resolveEstimate({ modelId: values.modelId, serviceId: service.id, rows: data.prices, requiresInspection: service.requiresInspection })
      : null;
  const chosenOption = estimate?.kind === "priced" ? (estimate.options.find((o) => o.optionId === (values.repairOptionId || null)) ?? estimate.options[0]) : null;

  const next = async () => {
    const ok = await trigger(STEPS[step].fields, { shouldFocus: true });
    if (!ok) {
      shake();
      return;
    }
    if (step === 0 && estimate?.kind === "priced" && estimate.options.length > 1 && !values.repairOptionId && chosenOption?.optionId) {
      setValue("repairOptionId", chosenOption.optionId);
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onSubmit = handleSubmit((v) => {
    setFormError(null);
    startTransition(async () => {
      const res = await createBooking({ ...v, repairOptionId: v.repairOptionId || chosenOption?.optionId || undefined });
      if (res.ok) {
        toast.success("Booking confirmed");
        router.push(`/booking/confirmed?ref=${encodeURIComponent(res.reference)}`);
        return;
      }
      setFormError(res.message);
      if (res.fieldErrors) {
        let firstStep = STEPS.length - 1;
        for (const [field, message] of Object.entries(res.fieldErrors)) {
          setError(field as FieldPath<BookingInput>, { message });
          const idx = STEPS.findIndex((s) => s.fields.includes(field as FieldPath<BookingInput>));
          if (idx >= 0) firstStep = Math.min(firstStep, idx);
        }
        setStep(firstStep);
      }
    });
  });

  const slotLabel = slots.find((s) => s.id === values.preferredSlot)?.label;
  const phoneLabel = model ? deviceName(brand?.name, model.name) : values.deviceLabel;

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-12 lg:grid-cols-[1.5fr_1fr]">
      <div>
        {/* Animated progress: a filling rail plus step markers that turn into checks. */}
        <div className="mb-10">
          <div className="relative h-1 overflow-hidden rounded-full bg-graphite-800" aria-hidden>
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-electric-600 to-electric-400 transition-[width] duration-700 ease-[var(--ease-out-expo)]"
              style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }}
            />
          </div>
          <ol className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label="Booking steps">
            {STEPS.map((s, i) => (
              <li key={s.title} aria-current={i === step ? "step" : undefined} className={cn("flex items-center gap-2 transition-colors duration-300", i <= step ? "text-white" : "text-titanium-500")}>
                <span
                  className={cn(
                    "tabular flex size-6 items-center justify-center rounded-full border text-xs transition-[background-color,border-color,transform] duration-300",
                    i < step ? "border-electric-500 bg-electric-500" : i === step ? "scale-110 border-white" : "border-graphite-600",
                  )}
                >
                  {i < step ? <Check aria-hidden className="size-3.5" strokeWidth={3} /> : i + 1}
                </span>
                <span className={i === step ? "" : "hidden sm:inline"}>
                  {s.title}
                  {i < step && <span className="sr-only"> (done)</span>}
                </span>
              </li>
            ))}
          </ol>
        </div>

        <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step}
          initial={reduce ? { opacity: 0 } : { opacity: 0, x: 28 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, x: -18 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        >
        <div ref={stepRef}>
        <h2 className="type-wide text-h3 font-semibold text-white">{STEPS[step].title}</h2>

        {/* Honeypot (hidden from people, visible to naive bots) */}
        <div aria-hidden className="absolute left-[-9999px] h-px w-px overflow-hidden">
          <label>
            Company <input tabIndex={-1} autoComplete="off" {...register("company")} />
          </label>
        </div>

        <div className="mt-8 space-y-6">
          {step === 0 && (
            <>
              <div className="grid gap-6 sm:grid-cols-2">
                <Field id="brandId" label="Brand" error={errors.brandId?.message}>
                  <NativeSelect
                    {...register("brandId", {
                      onChange: () => {
                        setValue("modelId", "");
                        setValue("repairOptionId", "");
                      },
                    })}
                    disabled={notListed}
                  >
                    <option value="">Select a brand</option>
                    {data.brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                {notListed ? (
                  <Field id="deviceLabel" label="Your phone model" error={errors.deviceLabel?.message ?? errors.modelId?.message}>
                    <Input placeholder="e.g. Motorola Edge 50" autoComplete="off" {...register("deviceLabel")} />
                  </Field>
                ) : (
                  <Field id="modelId" label="Model" error={errors.modelId?.message}>
                    <NativeSelect {...register("modelId", { onChange: () => setValue("repairOptionId", "") })} disabled={!values.brandId}>
                      <option value="">{values.brandId ? "Select a model" : "Choose a brand first"}</option>
                      {models.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>
                )}
              </div>
              <label className="flex items-center gap-2.5 text-sm text-titanium-300">
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--color-electric-500)]"
                  checked={notListed}
                  onChange={(e) => {
                    setNotListed(e.target.checked);
                    setValue("modelId", "");
                    setValue("brandId", "");
                    setValue("repairOptionId", "");
                    if (!e.target.checked) setValue("deviceLabel", "");
                  }}
                />
                My phone isn&apos;t listed
              </label>

              <Field id="serviceId" label="What needs fixing?" hint="Not sure? Leave it as inspection and describe the problem next." error={errors.serviceId?.message}>
                <NativeSelect {...register("serviceId", { onChange: () => setValue("repairOptionId", "") })}>
                  <option value="">Not sure, needs inspection</option>
                  {offered.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>

              {estimate?.kind === "priced" && estimate.options.length > 1 && (
                <fieldset>
                  <legend className="mb-2 text-sm font-medium text-titanium-200">Part option</legend>
                  <div className="grid gap-2">
                    {estimate.options.map((o) => (
                      <label key={o.optionId ?? "base"} className={cn("flex cursor-pointer items-center justify-between gap-4 rounded-lg border px-4 py-3", (values.repairOptionId || estimate.options[0].optionId) === o.optionId ? "border-electric-500 bg-electric-500/10" : "border-graphite-700")}>
                        <span className="flex items-center gap-3">
                          <input type="radio" value={o.optionId ?? ""} className="accent-[var(--color-electric-500)]" {...register("repairOptionId")} checked={(values.repairOptionId || estimate.options[0].optionId) === o.optionId} />
                          <span className="text-white">{o.optionName}</span>
                        </span>
                        <span className="tabular text-sm text-titanium-300">{formatPriceRange(o.pricePaise, o.priceMaxPaise)}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
            </>
          )}

          {step === 1 && (
            <>
              <Field id="issueDescription" label="Describe the problem" hint="When did it start? Was the phone dropped or exposed to liquid?" error={errors.issueDescription?.message}>
                <Textarea rows={5} maxLength={2000} {...register("issueDescription")} />
              </Field>
              <fieldset>
                <legend className="mb-2 text-sm font-medium text-titanium-200">How would you like to hand over the phone?</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className={cn("flex cursor-pointer gap-3 rounded-lg border p-4", values.serviceMethod === "in_store" ? "border-electric-500 bg-electric-500/10" : "border-graphite-700")}>
                    <input type="radio" value="in_store" className="mt-1 accent-[var(--color-electric-500)]" {...register("serviceMethod")} />
                    <span>
                      <span className="block font-medium text-white">Visit the shop</span>
                      <span className="text-sm text-titanium-400">Bring your phone at your chosen time.</span>
                    </span>
                  </label>
                  <label className={cn("flex gap-3 rounded-lg border p-4", pickupEnabled ? "cursor-pointer" : "cursor-not-allowed opacity-50", values.serviceMethod === "pickup" ? "border-electric-500 bg-electric-500/10" : "border-graphite-700")}>
                    <input type="radio" value="pickup" disabled={!pickupEnabled} className="mt-1 accent-[var(--color-electric-500)]" {...register("serviceMethod")} />
                    <span>
                      <span className="block font-medium text-white">Doorstep pickup</span>
                      <span className="text-sm text-titanium-400">{pickupEnabled ? "We collect the phone from you." : "Not currently offered by the shop."}</span>
                    </span>
                  </label>
                </div>
              </fieldset>
              {values.serviceMethod === "pickup" && (
                <Field id="pickupAddress" label="Pickup address" error={errors.pickupAddress?.message}>
                  <Textarea rows={3} autoComplete="street-address" {...register("pickupAddress")} />
                </Field>
              )}
            </>
          )}

          {step === 2 && (
            <>
              <Field id="preferredDate" label="Preferred date" error={errors.preferredDate?.message}>
                <Input type="date" min={todayIST()} max={todayIST(maxAdvanceDays)} className="max-w-xs [color-scheme:dark]" {...register("preferredDate")} />
              </Field>
              <fieldset>
                <legend className="mb-2 text-sm font-medium text-titanium-200">Preferred time</legend>
                {slots.length ? (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {slots.map((s) => (
                      <label key={s.id} className={cn("cursor-pointer rounded-lg border px-4 py-3 text-sm transition-[border-color,background-color,transform] duration-200 active:scale-[0.98] focus-within:ring-2 focus-within:ring-electric-500/40", values.preferredSlot === s.id ? "border-electric-500 bg-electric-500/10 text-white" : "border-graphite-700 text-titanium-300 hover:border-graphite-600")}>
                        <input type="radio" value={s.id} className="sr-only" {...register("preferredSlot")} />
                        <span className="flex items-center justify-between gap-2">
                          {s.label}
                          {values.preferredSlot === s.id && <Check aria-hidden className="size-4 text-electric-300" />}
                        </span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <Notice tone="warning">Time slots haven&apos;t been configured yet. Please contact the shop to arrange a time.</Notice>
                )}
                {errors.preferredSlot?.message && <p role="alert" className="mt-1.5 text-[0.8125rem] text-danger">{errors.preferredSlot.message}</p>}
                <p className="mt-2 text-[0.8125rem] text-titanium-500">The shop will confirm your slot. It may be adjusted if fully booked.</p>
              </fieldset>
            </>
          )}

          {step === 3 && (
            <>
              <div className="grid gap-6 sm:grid-cols-2">
                <Field id="fullName" label="Your name" error={errors.fullName?.message}>
                  <Input autoComplete="name" {...register("fullName")} />
                </Field>
                <Field id="phone" label="Mobile number" hint="Used to track your repair." error={errors.phone?.message}>
                  <Input type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" {...register("phone")} />
                </Field>
              </div>
              <Field id="email" label="Email" optional error={errors.email?.message}>
                <Input type="email" autoComplete="email" {...register("email")} />
              </Field>
              <Field id="notes" label="Anything else?" optional error={errors.notes?.message}>
                <Textarea rows={3} maxLength={1000} {...register("notes")} />
              </Field>
              {whatsappEnabled && (
                <label className="flex gap-3 text-sm text-titanium-300">
                  <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-electric-500)]" {...register("whatsappConsent")} />
                  Send me booking and repair updates on WhatsApp. You can opt out at any time.
                </label>
              )}
              <div>
                <label className="flex gap-3 text-sm text-titanium-300">
                  <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-electric-500)]" aria-invalid={errors.contactConsent ? true : undefined} {...register("contactConsent")} />
                  I agree that the shop may contact me about this repair and store these details to provide the service.
                </label>
                {errors.contactConsent?.message && <p role="alert" className="mt-1.5 text-[0.8125rem] text-danger">{errors.contactConsent.message}</p>}
              </div>
            </>
          )}

          {step === 4 && (
            <dl className="divide-y divide-graphite-800 border-y border-graphite-800">
              {[
                ["Phone", phoneLabel || "—"],
                ["Repair", service?.name ?? "Inspection"],
                ["Part option", chosenOption && estimate?.kind === "priced" && estimate.options.length > 1 ? chosenOption.optionName : null],
                ["Problem", values.issueDescription],
                ["Handover", values.serviceMethod === "pickup" ? `Pickup: ${values.pickupAddress}` : "Visit the shop"],
                ["Preferred time", values.preferredDate ? `${formatDate(values.preferredDate)}${slotLabel ? `, ${slotLabel}` : ""}` : "—"],
                ["Contact", `${values.fullName}, ${values.phone}${values.email ? `, ${values.email}` : ""}`],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr]">
                    <dt className="text-sm text-titanium-500">{k}</dt>
                    <dd className="whitespace-pre-line text-titanium-200">{v}</dd>
                  </div>
                ))}
            </dl>
          )}
        </div>
        </div>
        </motion.div>
        </AnimatePresence>

        {formError && (
          <Notice tone="warning" className="mt-8">
            {formError}
          </Notice>
        )}

        <div className="mt-10 flex items-center gap-3">
          {step > 0 && (
            <Button type="button" variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={pending}>
              <ChevronLeft /> Back
            </Button>
          )}
          {step < STEPS.length - 1 ? (
            // Distinct keys: React must not reuse this element as the submit
            // button, or the click that advances to Review would submit the form.
            <Button key="continue" type="button" size="lg" onClick={next}>
              Continue
            </Button>
          ) : (
            <Button key="submit" type="submit" size="lg" variant="accent" disabled={pending || !slots.length}>
              {pending && <Loader2 className="animate-spin" />}
              {pending ? "Booking…" : "Confirm booking"}
            </Button>
          )}
        </div>
      </div>

      {/* Summary / estimate */}
      <aside className="h-fit rounded-xl border border-graphite-800 bg-graphite-950 p-6 lg:sticky lg:top-24">
        <p className="text-sm text-titanium-500">Your repair</p>
        <p className="type-wide mt-2 text-lg font-semibold text-white">{phoneLabel || "Choose your phone"}</p>
        <p className="text-titanium-400">{service?.name ?? "Inspection"}</p>
        <div className="mt-6 border-t border-graphite-800 pt-5">
          {chosenOption ? (
            <>
              <p className="flex items-center gap-2 text-sm text-titanium-500">Indicative price {chosenOption.isDemo && <DemoBadge />}</p>
              <p className="type-machined tabular mt-1 text-3xl text-white">{formatPriceRange(chosenOption.pricePaise, chosenOption.priceMaxPaise)}</p>
            </>
          ) : (
            <p className="text-sm text-titanium-300">{values.modelId && service ? "Quotation after inspection" : "Price shown once phone and repair are chosen"}</p>
          )}
          <p className="mt-4 text-[0.8125rem] leading-relaxed text-titanium-500">{disclaimer}</p>
        </div>
      </aside>
    </form>
  );
}
