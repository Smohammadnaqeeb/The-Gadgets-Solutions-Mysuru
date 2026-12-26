import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { saveGalleryItem, toggleGalleryItem } from "@/app/admin/manage-actions";
import { AdminHeader, Panel } from "@/components/dashboard/ui";
import { ActionButton, ActionForm } from "@/components/dashboard/action-form";
import { BeforeAfter } from "@/components/homepage/gallery-preview";
import { Badge } from "@/components/ui/badge";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/form-controls";

export const metadata = { title: "Gallery" };

export default async function GalleryAdmin() {
  await requireAdmin();
  const supabase = await createClient();
  const [{ data: items }, { data: models }, { data: services }] = await Promise.all([
    supabase.from("gallery_images").select("*").order("created_at", { ascending: false }),
    supabase.from("phone_models").select("id, name, phone_brands(name)").order("name"),
    supabase.from("repair_services").select("id, name").order("sort_order"),
  ]);
  return (
    <>
      <AdminHeader title="Gallery" description="Before-and-after photos for the Our work page. Use only photos of real repairs, with customer details out of frame." />
      <div className="grid gap-6 xl:grid-cols-[1fr_1.2fr]">
        <Panel title="Add a repair">
          <ActionForm action={saveGalleryItem} submitLabel="Save" className="grid gap-3">
            <Field id="g-title" label="Title"><Input name="title" placeholder="e.g. Shattered display, iPhone 13" required /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="g-before" label="Before photo"><Input name="before" type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="h-auto py-2" /></Field>
              <Field id="g-after" label="After photo"><Input name="after" type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="h-auto py-2" /></Field>
              <Field id="g-model" label="Phone" optional><NativeSelect name="model_id" defaultValue=""><option value="">—</option>{models?.map((m) => <option key={m.id} value={m.id}>{(m.phone_brands as { name: string } | null)?.name} {m.name}</option>)}</NativeSelect></Field>
              <Field id="g-service" label="Repair" optional><NativeSelect name="service_id" defaultValue=""><option value="">—</option>{services?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></Field>
            </div>
            <Field id="g-problem" label="Problem" optional><Input name="problem" /></Field>
            <Field id="g-result" label="Result" optional><Input name="result" /></Field>
            <Field id="g-desc" label="Description" optional><Textarea name="description" rows={3} /></Field>
            <label className="flex items-center gap-2 text-sm text-titanium-300"><input type="checkbox" name="genuine" className="accent-[var(--color-electric-500)]" /> These are photos of a real repair done by the shop</label>
            <label className="flex items-center gap-2 text-sm text-titanium-300"><input type="checkbox" name="publish" defaultChecked className="accent-[var(--color-electric-500)]" /> Publish</label>
          </ActionForm>
        </Panel>
        <Panel title={`Items (${items?.length ?? 0})`}>
          {items?.length ? (
            <ul className="grid gap-6 sm:grid-cols-2">
              {items.map((g) => (
                <li key={g.id}>
                  <BeforeAfter item={g} sizes="300px" />
                  <div className="mt-2 flex items-center justify-between">
                    {g.is_published ? <Badge tone="success">Published</Badge> : <Badge>Hidden</Badge>}
                    <ActionButton size="sm" variant="ghost" action={toggleGalleryItem.bind(null, g.id, !g.is_published)}>{g.is_published ? "Hide" : "Publish"}</ActionButton>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-titanium-500">No photos yet.</p>
          )}
        </Panel>
      </div>
    </>
  );
}
