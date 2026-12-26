import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { saveBrand, saveModel, toggleBrand, toggleModel } from "./actions";
import { AdminHeader, Panel } from "@/components/dashboard/ui";
import { ActionButton, ActionForm } from "@/components/dashboard/action-form";
import { Badge } from "@/components/ui/badge";
import { Field, Input } from "@/components/ui/form-controls";

export const metadata = { title: "Phones" };

type Props = { searchParams: Promise<{ brand?: string }> };

export default async function CatalogPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: brands }, { data: models }] = await Promise.all([
    supabase.from("phone_brands").select("*").order("sort_order").order("name"),
    supabase.from("phone_models").select("*").order("sort_order").order("name"),
  ]);
  const selected = brands?.find((b) => b.slug === sp.brand) ?? brands?.[0];
  const brandModels = models?.filter((m) => m.brand_id === selected?.id) ?? [];

  return (
    <>
      <AdminHeader title="Phones" description="Brands and models shown on the website. Hidden items stay in history but disappear from booking and pricing." />
      <div className="grid gap-6 xl:grid-cols-[18rem_1fr]">
        <Panel title="Brands">
          <ul className="space-y-1">
            {brands?.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-2">
                <a href={`?brand=${b.slug}`} className={`rounded px-2 py-1.5 text-sm ${selected?.id === b.id ? "bg-graphite-850 text-white" : "text-titanium-300 hover:text-white"}`}>
                  {b.name} {!b.is_active && <span className="text-titanium-500">(hidden)</span>}
                </a>
                <span className="flex items-center gap-1">
                  {b.is_demo && <Badge tone="warning">Demo</Badge>}
                  <ActionButton size="sm" variant="ghost" action={toggleBrand.bind(null, b.id, !b.is_active)}>{b.is_active ? "Hide" : "Show"}</ActionButton>
                </span>
              </li>
            ))}
          </ul>
          <ActionForm action={saveBrand} submitLabel="Add brand" submitVariant="outline" className="mt-5 space-y-3 border-t border-graphite-800 pt-4">
            <Field id="brand-name" label="New brand name"><Input name="name" required maxLength={60} /></Field>
          </ActionForm>
        </Panel>

        {selected && (
          <div className="space-y-6">
            <Panel title={`${selected.name}: details`}>
              <ActionForm action={saveBrand} submitLabel="Save brand" submitVariant="outline" resetOnSuccess={false} className="grid gap-3 sm:grid-cols-3">
                <input type="hidden" name="id" value={selected.id} />
                <Field id="b-name" label="Name"><Input name="name" defaultValue={selected.name} required /></Field>
                <Field id="b-slug" label="URL slug"><Input name="slug" defaultValue={selected.slug} required /></Field>
                <Field id="b-sort" label="Order"><Input name="sort_order" type="number" min={0} defaultValue={selected.sort_order} /></Field>
              </ActionForm>
            </Panel>

            <Panel title={`${selected.name}: models (${brandModels.length})`}>
              <ul className="divide-y divide-graphite-850">
                {brandModels.map((m) => (
                  <li key={m.id} className="py-3">
                    <details>
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                        <span className="text-sm text-white">
                          {m.name} <span className="text-titanium-500">{m.release_year ?? ""}</span> {!m.is_active && <Badge>Discontinued</Badge>} {m.is_demo && <Badge tone="warning">Demo</Badge>}
                        </span>
                        <span className="text-xs text-electric-400">Edit</span>
                      </summary>
                      <ActionForm action={saveModel} submitLabel="Save model" submitVariant="outline" resetOnSuccess={false} className="mt-3 grid gap-3 sm:grid-cols-2">
                        <input type="hidden" name="id" value={m.id} />
                        <input type="hidden" name="brand_id" value={selected.id} />
                        <Field id={`m-name-${m.id}`} label="Name"><Input name="name" defaultValue={m.name} required /></Field>
                        <Field id={`m-slug-${m.id}`} label="Slug"><Input name="slug" defaultValue={m.slug} required /></Field>
                        <Field id={`m-series-${m.id}`} label="Series" optional><Input name="series" defaultValue={m.series ?? ""} /></Field>
                        <Field id={`m-year-${m.id}`} label="Release year" optional><Input name="release_year" type="number" defaultValue={m.release_year ?? ""} /></Field>
                        <Field id={`m-img-${m.id}`} label="Image" optional hint={m.image_url ? "An image is set; upload to replace." : "JPEG, PNG, WebP or AVIF, up to 5 MB."}>
                          <Input name="image" type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="h-auto py-2" />
                        </Field>
                      </ActionForm>
                      <div className="mt-2">
                        <ActionButton size="sm" variant={m.is_active ? "danger" : "outline"} action={toggleModel.bind(null, m.id, !m.is_active)}>
                          {m.is_active ? "Mark discontinued" : "Re-enable model"}
                        </ActionButton>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
              <ActionForm action={saveModel} submitLabel="Add model" className="mt-5 grid gap-3 border-t border-graphite-800 pt-4 sm:grid-cols-3">
                <input type="hidden" name="brand_id" value={selected.id} />
                <Field id="new-model" label="New model name"><Input name="name" required /></Field>
                <Field id="new-series" label="Series" optional><Input name="series" /></Field>
                <Field id="new-year" label="Release year" optional><Input name="release_year" type="number" /></Field>
              </ActionForm>
            </Panel>
          </div>
        )}
      </div>
    </>
  );
}
