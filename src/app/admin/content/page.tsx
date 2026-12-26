import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { deleteFaq, saveFaq, saveReview, toggleReview } from "@/app/admin/manage-actions";
import { AdminHeader, Panel } from "@/components/dashboard/ui";
import { ActionButton, ActionForm } from "@/components/dashboard/action-form";
import { Badge } from "@/components/ui/badge";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/form-controls";
import { Notice } from "@/components/ui/misc";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Reviews & FAQs" };

export default async function ContentPage() {
  await requireAdmin();
  const supabase = await createClient();
  const [{ data: reviews }, { data: faqs }, { data: services }] = await Promise.all([
    supabase.from("reviews").select("*").order("created_at", { ascending: false }),
    supabase.from("faqs").select("*").order("sort_order"),
    supabase.from("repair_services").select("id, name").order("sort_order"),
  ]);

  return (
    <>
      <AdminHeader title="Reviews & FAQs" />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Customer reviews">
          <Notice className="mb-5">
            Only add genuine reviews, copied as written from the shop&apos;s Google Business Profile or received directly. Automatic Google review import needs a
            Places API key (not configured); until then, link to the Google profile in Settings.
          </Notice>
          <ul className="mb-6 space-y-3">
            {reviews?.map((r) => (
              <li key={r.id} className="rounded-lg border border-graphite-800 p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white">{r.author_name} · {r.rating}/5 {r.source === "google" && <Badge className="ml-1">Google</Badge>}</span>
                  <ActionButton size="sm" variant="ghost" action={toggleReview.bind(null, r.id, !r.is_published)}>{r.is_published ? "Hide" : "Publish"}</ActionButton>
                </div>
                {r.body && <p className="mt-1 text-titanium-300">{r.body}</p>}
                {r.review_date && <p className="mt-1 text-xs text-titanium-500">{formatDate(r.review_date)}</p>}
              </li>
            ))}
            {!reviews?.length && <li className="text-sm text-titanium-500">No reviews added.</li>}
          </ul>
          <ActionForm action={saveReview} submitLabel="Add review" className="grid gap-3 sm:grid-cols-2">
            <Field id="r-name" label="Reviewer name (as shown publicly)"><Input name="author_name" required /></Field>
            <Field id="r-rating" label="Rating"><NativeSelect name="rating" defaultValue="5">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}</option>)}</NativeSelect></Field>
            <Field id="r-body" label="Review text" className="sm:col-span-2"><Textarea name="body" rows={3} /></Field>
            <Field id="r-date" label="Review date" optional><Input name="review_date" type="date" className="[color-scheme:dark]" /></Field>
            <Field id="r-source" label="Source"><NativeSelect name="source" defaultValue="google"><option value="google">Google</option><option value="manual">Received directly</option></NativeSelect></Field>
            <Field id="r-url" label="Link to the review" optional className="sm:col-span-2"><Input name="source_url" type="url" placeholder="https://" /></Field>
            <label className="flex items-center gap-2 text-sm text-titanium-300 sm:col-span-2"><input type="checkbox" name="genuine" className="accent-[var(--color-electric-500)]" /> This is a genuine review from a real customer</label>
            <label className="flex items-center gap-2 text-sm text-titanium-300 sm:col-span-2"><input type="checkbox" name="publish" defaultChecked className="accent-[var(--color-electric-500)]" /> Publish on the website</label>
          </ActionForm>
        </Panel>

        <Panel title="Frequently asked questions">
          <ul className="mb-6 space-y-2">
            {faqs?.map((f) => (
              <li key={f.id} className="rounded-lg border border-graphite-800 p-3 text-sm">
                <details>
                  <summary className="cursor-pointer text-white">{f.question} {f.is_demo && <Badge tone="warning" className="ml-1">Demo</Badge>} {!f.is_published && <Badge className="ml-1">Hidden</Badge>}</summary>
                  <ActionForm action={saveFaq} submitLabel="Save" submitVariant="outline" resetOnSuccess={false} className="mt-3 space-y-3">
                    <input type="hidden" name="id" value={f.id} />
                    <Field id={`q-${f.id}`} label="Question"><Input name="question" defaultValue={f.question} required /></Field>
                    <Field id={`a-${f.id}`} label="Answer"><Textarea name="answer" rows={3} defaultValue={f.answer} required /></Field>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <Field id={`c-${f.id}`} label="Category"><Input name="category" defaultValue={f.category} /></Field>
                      <Field id={`s-${f.id}`} label="Service" optional><NativeSelect name="service_id" defaultValue={f.service_id ?? ""}><option value="">General</option>{services?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></Field>
                      <Field id={`o-${f.id}`} label="Order"><Input name="sort_order" type="number" min={0} defaultValue={f.sort_order} /></Field>
                    </div>
                    <label className="flex items-center gap-2 text-sm text-titanium-300"><input type="checkbox" name="is_published" defaultChecked={f.is_published} className="accent-[var(--color-electric-500)]" /> Published</label>
                  </ActionForm>
                  <ActionButton size="sm" variant="danger" className="mt-2" action={deleteFaq.bind(null, f.id)} confirm="Delete this FAQ permanently?">Delete</ActionButton>
                </details>
              </li>
            ))}
          </ul>
          <ActionForm action={saveFaq} submitLabel="Add FAQ" className="space-y-3">
            <Field id="nf-q" label="Question"><Input name="question" required /></Field>
            <Field id="nf-a" label="Answer"><Textarea name="answer" rows={3} required /></Field>
            <Field id="nf-s" label="Show on service page" optional><NativeSelect name="service_id" defaultValue=""><option value="">General (homepage)</option>{services?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></Field>
            <input type="hidden" name="is_published" value="on" />
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
