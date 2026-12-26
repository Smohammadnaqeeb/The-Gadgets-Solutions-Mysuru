import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { saveOption, savePriceRow, toggleOption } from "@/app/admin/catalog/actions";
import { AdminHeader, Panel } from "@/components/dashboard/ui";
import { ActionButton, ActionForm } from "@/components/dashboard/action-form";
import { ServiceForm } from "@/components/dashboard/service-form";
import { Badge } from "@/components/ui/badge";
import { Field, Input, NativeSelect } from "@/components/ui/form-controls";

export const metadata = { title: "Edit service" };

export default async function ServiceAdmin({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ brand?: string }> }) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const { data: service } = await supabase.from("repair_services").select("*").eq("id", id).maybeSingle();
  if (!service) notFound();

  const [{ data: options }, { data: brands }, { data: models }, { data: mrs }] = await Promise.all([
    supabase.from("repair_options").select("*").eq("service_id", id).order("sort_order"),
    supabase.from("phone_brands").select("id, name, slug").order("sort_order"),
    supabase.from("phone_models").select("id, name, brand_id, is_active").order("sort_order"),
    supabase.from("model_repair_services").select("id, model_id, is_available, service_prices(id, repair_option_id, price_paise, duration_minutes, warranty_days, is_demo)").eq("service_id", id),
  ]);
  const brand = brands?.find((b) => b.slug === sp.brand) ?? brands?.[0];
  const activeOptions = options?.filter((o) => o.is_active) ?? [];
  const columns: { key: string; label: string }[] = activeOptions.length ? activeOptions.map((o) => ({ key: o.id, label: o.name })) : [{ key: "base", label: "Price" }];
  const byModel = new Map((mrs ?? []).map((r) => [r.model_id, r]));

  return (
    <>
      <AdminHeader title={service.name} description="Edit the service, its part options, and per-model availability and prices." />
      <div className="space-y-6">
        <Panel title="Prices by model">
          <nav className="mb-4 flex flex-wrap gap-1" aria-label="Brand">
            {brands?.map((b) => (
              <a key={b.id} href={`?brand=${b.slug}`} className={`rounded-full border px-3 py-1 text-sm ${brand?.id === b.id ? "border-electric-500 text-white" : "border-graphite-700 text-titanium-400 hover:text-white"}`}>{b.name}</a>
            ))}
          </nav>
          <p className="mb-4 text-sm text-titanium-500">Prices in rupees. Leave a price empty to show “Contact us for a quotation” for that option. Untick “Offered” to hide this repair for the model.</p>
          <div className="space-y-2">
            {models?.filter((m) => m.brand_id === brand?.id).map((m) => {
              const row = byModel.get(m.id);
              const priceFor = (key: string) => row?.service_prices.find((p) => (key === "base" ? p.repair_option_id === null : p.repair_option_id === key));
              const first = row?.service_prices[0];
              const demo = row?.service_prices.some((p) => p.is_demo);
              return (
                <ActionForm key={m.id} action={savePriceRow.bind(null, id, m.id)} submitLabel="Save" submitVariant="outline" resetOnSuccess={false} className="flex flex-wrap items-end gap-3 rounded-lg border border-graphite-800 p-3 [&>button]:mt-0">
                  <div className="w-44">
                    <p className="text-sm text-white">{m.name} {!m.is_active && <span className="text-titanium-500">(disc.)</span>}</p>
                    <label className="mt-1 flex items-center gap-2 text-xs text-titanium-400">
                      <input type="checkbox" name="available" defaultChecked={row ? row.is_available : false} className="accent-[var(--color-electric-500)]" /> Offered {demo && <Badge tone="warning">Demo</Badge>}
                    </label>
                  </div>
                  {columns.map((c) => (
                    <div key={c.key} className="w-32">
                      <label className="mb-1 block text-xs text-titanium-500" htmlFor={`p-${m.id}-${c.key}`}>{c.label}</label>
                      <Input id={`p-${m.id}-${c.key}`} name={`price:${c.key}`} type="number" min={0} step="1" defaultValue={priceFor(c.key) ? priceFor(c.key)!.price_paise / 100 : ""} className="h-9" />
                    </div>
                  ))}
                  <div className="w-24">
                    <label className="mb-1 block text-xs text-titanium-500" htmlFor={`d-${m.id}`}>Minutes</label>
                    <Input id={`d-${m.id}`} name="duration" type="number" min={1} defaultValue={first?.duration_minutes ?? ""} className="h-9" />
                  </div>
                  <div className="w-24">
                    <label className="mb-1 block text-xs text-titanium-500" htmlFor={`w-${m.id}`}>Warranty days</label>
                    <Input id={`w-${m.id}`} name="warranty" type="number" min={0} defaultValue={first?.warranty_days ?? ""} className="h-9" />
                  </div>
                </ActionForm>
              );
            })}
          </div>
        </Panel>

        <Panel title="Part options">
          {options?.length ? (
            <ul className="mb-4 space-y-2">
              {options.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-titanium-200">{o.name} <Badge className="ml-1">{o.part_grade.replace("_", " ")}</Badge> {!o.is_active && <Badge>Disabled</Badge>}</span>
                  <ActionButton size="sm" variant="ghost" action={toggleOption.bind(null, o.id, !o.is_active)}>{o.is_active ? "Disable" : "Enable"}</ActionButton>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-4 text-sm text-titanium-500">No options: each model has a single price.</p>
          )}
          <ActionForm action={saveOption.bind(null, id)} submitLabel="Add option" submitVariant="outline" className="grid gap-3 sm:grid-cols-3">
            <Field id="o-name" label="Option name"><Input name="name" placeholder="e.g. OEM-grade display" required /></Field>
            <Field id="o-grade" label="Part grade">
              <NativeSelect name="part_grade" defaultValue="premium">
                {["original", "oem", "premium", "compatible", "refurbished", "not_applicable"].map((g) => <option key={g} value={g}>{g.replace("_", " ")}</option>)}
              </NativeSelect>
            </Field>
            <Field id="o-desc" label="Description" optional><Input name="description" /></Field>
          </ActionForm>
        </Panel>

        <Panel title="Service details">
          <ServiceForm service={service} />
        </Panel>
      </div>
    </>
  );
}
