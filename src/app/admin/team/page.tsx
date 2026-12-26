import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { grantStaff, setAdminActive, setTechnicianActive } from "@/app/admin/manage-actions";
import { AdminHeader, Panel } from "@/components/dashboard/ui";
import { ActionButton, ActionForm } from "@/components/dashboard/action-form";
import { Badge } from "@/components/ui/badge";
import { Field, Input, NativeSelect } from "@/components/ui/form-controls";

export const metadata = { title: "Team" };

export default async function TeamPage() {
  const me = await requireAdmin();
  const supabase = await createClient();
  const [{ data: admins }, { data: techs }, { data: isOwner }, { data: perf }] = await Promise.all([
    supabase.from("administrators").select("profile_id, is_owner, is_active, profiles!administrators_profile_id_fkey(full_name, email)"),
    supabase.from("technicians").select("id, display_name, is_active, profile_id, profiles(email)").order("display_name"),
    supabase.rpc("is_owner"),
    supabase.from("repair_jobs").select("technician_id, status"),
  ]);
  const stats = new Map<string, { active: number; done: number }>();
  for (const j of perf ?? []) {
    if (!j.technician_id) continue;
    const s = stats.get(j.technician_id) ?? { active: 0, done: 0 };
    if (j.status === "delivered" || j.status === "ready_for_pickup") s.done++;
    else if (j.status !== "cancelled") s.active++;
    stats.set(j.technician_id, s);
  }

  return (
    <>
      <AdminHeader title="Team" description="Staff access is granted to existing accounts. Ask the person to create an account first, then add them here." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Technicians">
          <ul className="divide-y divide-graphite-850">
            {techs?.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span className="text-white">{t.display_name} <span className="text-titanium-500">{(t.profiles as { email: string | null } | null)?.email}</span></span>
                <span className="flex items-center gap-3 text-titanium-400">
                  <span className="tabular">{stats.get(t.id)?.active ?? 0} active · {stats.get(t.id)?.done ?? 0} completed</span>
                  {!t.is_active && <Badge>Inactive</Badge>}
                  <ActionButton size="sm" variant="ghost" action={setTechnicianActive.bind(null, t.id, !t.is_active)}>{t.is_active ? "Deactivate" : "Activate"}</ActionButton>
                </span>
              </li>
            ))}
            {!techs?.length && <li className="py-2 text-sm text-titanium-500">No technicians yet.</li>}
          </ul>
        </Panel>
        <Panel title="Administrators">
          <ul className="divide-y divide-graphite-850">
            {admins?.map((a) => {
              const p = a.profiles as { full_name: string | null; email: string | null } | null;
              return (
                <li key={a.profile_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <span className="text-white">{p?.full_name ?? p?.email} {a.is_owner && <Badge tone="electric" className="ml-1">Owner</Badge>} {!a.is_active && <Badge>Inactive</Badge>}</span>
                  {isOwner && a.profile_id !== me.id && !a.is_owner && (
                    <ActionButton size="sm" variant="ghost" action={setAdminActive.bind(null, a.profile_id, !a.is_active)} confirm={a.is_active ? "Remove this person's admin access?" : undefined}>{a.is_active ? "Remove access" : "Restore"}</ActionButton>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel title="Add staff" className="xl:col-span-2">
          <ActionForm action={grantStaff} submitLabel="Grant access" className="grid gap-3 sm:grid-cols-3">
            <Field id="t-email" label="Account email"><Input name="email" type="email" required /></Field>
            <Field id="t-role" label="Role">
              <NativeSelect name="role" defaultValue="technician">
                <option value="technician">Technician</option>
                {isOwner && <option value="admin">Administrator</option>}
              </NativeSelect>
            </Field>
            <Field id="t-name" label="Display name" optional><Input name="display_name" /></Field>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
