import { saveService } from "@/app/admin/catalog/actions";
import { ActionForm } from "@/components/dashboard/action-form";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/form-controls";
import type { RepairService } from "@/lib/catalog/queries";

const COMPONENTS = ["screen", "battery", "camera", "charging_port", "speaker", "back_panel", "microphone", "earpiece", "buttons", "motherboard", "network", "sensors", "software", "water_damage", "data", "other"];

export function ServiceForm({ service }: { service?: RepairService }) {
  return (
    <ActionForm action={saveService} submitLabel={service ? "Save service" : "Create service"} resetOnSuccess={!service} className="grid gap-4 sm:grid-cols-2">
      {service && <input type="hidden" name="id" value={service.id} />}
      <Field id="s-name" label="Name"><Input name="name" defaultValue={service?.name} required maxLength={80} /></Field>
      <Field id="s-slug" label="URL slug" hint="Leave blank to generate from the name." optional><Input name="slug" defaultValue={service?.slug} /></Field>
      <Field id="s-component" label="Phone part" hint="Links the service to the interactive phone.">
        <NativeSelect name="component" defaultValue={service?.component ?? "other"}>
          {COMPONENTS.map((c) => <option key={c} value={c}>{c.replace("_", " ")}</option>)}
        </NativeSelect>
      </Field>
      <Field id="s-sort" label="Display order"><Input name="sort_order" type="number" min={0} defaultValue={service?.sort_order ?? 0} /></Field>
      <Field id="s-short" label="Short description" className="sm:col-span-2"><Input name="short_description" defaultValue={service?.short_description} maxLength={200} /></Field>
      <Field id="s-desc" label="Full description" className="sm:col-span-2"><Textarea name="description" rows={4} defaultValue={service?.description} /></Field>
      <Field id="s-symptoms" label="Common symptoms" hint="One per line."><Textarea name="symptoms" rows={5} defaultValue={service?.symptoms.join("\n")} /></Field>
      <Field id="s-steps" label="Repair procedure" hint="One step per line."><Textarea name="procedure_steps" rows={5} defaultValue={service?.procedure_steps.join("\n")} /></Field>
      <Field id="s-dur" label="Default duration (minutes)" optional><Input name="default_duration_minutes" type="number" min={1} defaultValue={service?.default_duration_minutes ?? ""} /></Field>
      <Field id="s-war" label="Default warranty (days)" optional><Input name="default_warranty_days" type="number" min={0} defaultValue={service?.default_warranty_days ?? ""} /></Field>
      <Field id="s-terms" label="Warranty terms" optional className="sm:col-span-2"><Textarea name="warranty_terms" rows={3} defaultValue={service?.warranty_terms ?? ""} /></Field>
      <div className="flex flex-wrap gap-6 text-sm text-titanium-300 sm:col-span-2">
        <label className="flex items-center gap-2"><input type="checkbox" name="requires_inspection" defaultChecked={service?.requires_inspection} className="accent-[var(--color-electric-500)]" /> Outcome only known after inspection</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="is_active" defaultChecked={service?.is_active ?? true} className="accent-[var(--color-electric-500)]" /> Live on the website</label>
      </div>
    </ActionForm>
  );
}
