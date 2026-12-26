import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import * as A from "@/app/admin/repairs/actions";
import { AdminHeader, Panel, RepairStatusBadge } from "@/components/dashboard/ui";
import { ActionButton, ActionForm } from "@/components/dashboard/action-form";
import { TechnicianSelect, QuotationSender, QuotationResponder, WarrantyStatusControl } from "@/components/dashboard/repair-controls";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Label, NativeSelect, Textarea } from "@/components/ui/form-controls";
import { REPAIR_STAGES } from "@/lib/tracking/types";
import { formatDate, formatDateTime, formatINR, deviceName } from "@/lib/format";
import { formatPhone } from "@/lib/validations/phone";

export const metadata = { title: "Repair" };

export default async function RepairDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireStaff();
  const isAdmin = user.role === "admin";
  const { id } = await params;
  const supabase = await createClient();

  const { data: job } = await supabase
    .from("repair_jobs")
    .select("*, phone_models(id, name, phone_brands(name)), repair_services(name), customers(id, full_name, phone, email, whatsapp_opt_in), technicians(id, display_name), bookings(issue_description, notes, quoted_price_paise)")
    .eq("id", id)
    .maybeSingle();
  if (!job) notFound();

  const [history, notes, diagnoses, parts, quotations, invoices, warranties, techs, inventory, photos] = await Promise.all([
    supabase.from("repair_status_history").select("*").eq("repair_job_id", id).order("created_at"),
    supabase.from("repair_notes").select("*, profiles(full_name)").eq("repair_job_id", id).order("created_at", { ascending: false }),
    supabase.from("diagnosis_reports").select("*").eq("repair_job_id", id).order("created_at", { ascending: false }),
    supabase.from("repair_parts").select("*, inventory(name, sku)").eq("repair_job_id", id).order("created_at"),
    supabase.from("quotations").select("*, quotation_items(*)").eq("repair_job_id", id).order("created_at", { ascending: false }),
    supabase.from("invoices").select("*").eq("repair_job_id", id).order("created_at", { ascending: false }),
    supabase.from("warranties").select("*").eq("repair_job_id", id).order("created_at", { ascending: false }),
    isAdmin ? supabase.from("technicians").select("id, display_name").eq("is_active", true).order("display_name") : Promise.resolve({ data: [] }),
    supabase.from("inventory").select("id, name, sku, quantity, selling_price_paise").eq("is_active", true).gt("quantity", 0).order("name"),
    supabase.storage.from("repair-photos").list(id, { limit: 50, sortBy: { column: "created_at", order: "desc" } }),
  ]);

  const photoUrls = photos.data?.length
    ? ((await supabase.storage.from("repair-photos").createSignedUrls(photos.data.map((p) => `${id}/${p.name}`), 3600)).data ?? [])
    : [];

  const m = job.phone_models as { id: string; name: string; phone_brands: { name: string } | null } | null;
  const c = job.customers as { id: string; full_name: string; phone: string; email: string | null; whatsapp_opt_in: boolean } | null;
  const booking = job.bookings as { issue_description: string; notes: string | null; quoted_price_paise: number | null } | null;
  const device = m ? deviceName(m.phone_brands?.name, m.name) : (job.device_label ?? "Phone");
  const approvedQuote = quotations.data?.find((q) => q.status === "approved");
  const draftQuote = quotations.data?.find((q) => q.status === "draft");

  return (
    <>
      <AdminHeader
        title={device}
        description={`${job.reference} · ${(job.repair_services as { name: string } | null)?.name ?? "Inspection"}`}
        actions={
          <>
            <RepairStatusBadge status={job.status} />
            <Badge>{job.payment_status.replace("_", " ")}</Badge>
            {job.is_demo && <Badge tone="warning">Demo</Badge>}
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          {/* Status */}
          <Panel title="Progress">
            <ActionForm action={A.updateRepairStatus.bind(null, id)} submitLabel="Update progress" resetOnSuccess={false}>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="status">Status</Label>
                  <NativeSelect id="status" name="status" defaultValue={job.status}>
                    {REPAIR_STAGES.map((s) => <option key={s.status} value={s.status}>{s.label}</option>)}
                    <option value="cancelled">Cancelled</option>
                  </NativeSelect>
                </div>
                <div>
                  <Label htmlFor="expected">Expected completion</Label>
                  <Input id="expected" name="expected" type="date" defaultValue={job.expected_completion_date ?? ""} className="[color-scheme:dark]" />
                </div>
              </div>
              <div className="mt-4">
                <Label htmlFor="customerNote">Message to customer with this update (optional)</Label>
                <Input id="customerNote" name="customerNote" maxLength={500} placeholder="Shown on the tracking page" />
              </div>
            </ActionForm>
            <ol className="mt-6 space-y-1.5 border-t border-graphite-800 pt-4 text-sm">
              {history.data?.map((h) => (
                <li key={h.id} className="flex flex-wrap justify-between gap-2 text-titanium-300">
                  <span>
                    {REPAIR_STAGES.find((s) => s.status === h.status)?.label ?? h.status}
                    {h.customer_note && <span className="text-titanium-500"> · &ldquo;{h.customer_note}&rdquo;</span>}
                  </span>
                  <span className="text-titanium-500">{formatDateTime(h.created_at)}</span>
                </li>
              ))}
            </ol>
          </Panel>

          {/* Diagnosis */}
          <Panel title="Diagnosis report">
            {diagnoses.data?.map((d) => (
              <div key={d.id} className="mb-5 rounded-lg border border-graphite-800 p-4 text-sm">
                <div className="flex justify-between gap-3">
                  <p className="text-titanium-500">{formatDateTime(d.created_at)}</p>
                  <a href={`/api/documents/diagnosis/${d.id}`} className="text-electric-400 hover:underline">PDF</a>
                </div>
                <p className="mt-2 text-titanium-200"><span className="text-titanium-500">Findings: </span>{d.inspection_findings}</p>
                {d.recommended_repairs && <p className="mt-1 text-titanium-300"><span className="text-titanium-500">Recommended: </span>{d.recommended_repairs}</p>}
                {d.estimated_cost_paise !== null && <p className="mt-1 text-titanium-300"><span className="text-titanium-500">Estimate: </span>{formatINR(d.estimated_cost_paise)}</p>}
                {d.customer_summary && <p className="mt-1 text-titanium-300"><span className="text-titanium-500">Customer sees: </span>{d.customer_summary}</p>}
              </div>
            ))}
            <details className="group">
              <summary className="cursor-pointer text-sm text-electric-400">{diagnoses.data?.length ? "Add another report" : "Write diagnosis report"}</summary>
              <ActionForm action={A.saveDiagnosis.bind(null, id)} submitLabel="Save report" className="mt-4 space-y-4">
                <Field id="reported_issue" label="Reported issue"><Textarea name="reported_issue" rows={2} defaultValue={booking?.issue_description ?? ""} required /></Field>
                <Field id="inspection_findings" label="Inspection findings"><Textarea name="inspection_findings" rows={3} required /></Field>
                <Field id="physical_condition" label="Physical condition" optional><Textarea name="physical_condition" rows={2} /></Field>
                <Field id="recommended_repairs" label="Recommended repairs" optional><Textarea name="recommended_repairs" rows={2} /></Field>
                <Field id="parts_required" label="Parts required" optional><Input name="parts_required" /></Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="estimated_cost" label="Estimated cost (₹)" optional><Input name="estimated_cost" type="number" min={0} step="1" /></Field>
                  <Field id="expected_completion_date" label="Expected completion" optional><Input name="expected_completion_date" type="date" className="[color-scheme:dark]" /></Field>
                </div>
                <Field id="technician_notes" label="Technician notes (internal only)" optional><Textarea name="technician_notes" rows={2} /></Field>
                <Field id="customer_summary" label="Summary for the customer" hint="Shown on the tracking page. Plain language, no internal details." optional><Textarea name="customer_summary" rows={2} /></Field>
              </ActionForm>
            </details>
          </Panel>

          {/* Quotation */}
          <Panel title="Quotation" actions={!draftQuote ? <ActionButton size="sm" variant="outline" action={A.createQuotation.bind(null, id)}>New quotation</ActionButton> : null}>
            {quotations.data?.length ? (
              <div className="space-y-5">
                {quotations.data.map((q) => (
                  <div key={q.id} className="rounded-lg border border-graphite-800 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium text-white">{q.number}</p>
                      <span className="flex items-center gap-3">
                        <Badge tone={q.status === "approved" ? "success" : q.status === "sent" ? "electric" : q.status === "rejected" ? "danger" : "neutral"}>{q.status}</Badge>
                        <a href={`/api/documents/quotation/${q.id}`} className="text-sm text-electric-400 hover:underline">PDF</a>
                      </span>
                    </div>
                    <ul className="mt-3 space-y-1 text-sm">
                      {[...q.quotation_items].sort((a, b) => a.sort_order - b.sort_order).map((it) => (
                        <li key={it.id} className="flex items-center justify-between gap-3 text-titanium-300">
                          <span>{it.description}{it.quantity > 1 && ` × ${it.quantity}`}</span>
                          <span className="flex items-center gap-3">
                            <span className="tabular">{formatINR(it.line_total_paise)}</span>
                            {q.status === "draft" && <ActionButton size="sm" variant="ghost" action={A.removeQuotationItem.bind(null, id, it.id)} aria-label={`Remove ${it.description}`}>×</ActionButton>}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="tabular mt-2 flex justify-between border-t border-graphite-800 pt-2 font-semibold text-white"><span>Total</span><span>{formatINR(q.total_paise)}</span></p>
                    {q.status === "draft" && (
                      <>
                        <ActionForm action={A.addQuotationItem.bind(null, id, q.id)} submitLabel="Add line" submitVariant="outline" className="mt-4 grid gap-3 sm:grid-cols-[1fr_5rem_8rem]">
                          <Input name="description" placeholder="e.g. Display replacement (premium)" aria-label="Line description" required />
                          <Input name="quantity" type="number" min={1} defaultValue={1} aria-label="Quotation line quantity" />
                          <Input name="unit_price" type="number" min={0} placeholder="Price ₹" aria-label="Quotation line price in rupees" required />
                        </ActionForm>
                        <QuotationSender action={A.sendQuotation.bind(null, id, q.id)} />
                      </>
                    )}
                    {q.status === "sent" && isAdmin && <QuotationResponder action={A.recordQuotationResponse.bind(null, id, q.id)} />}
                    {q.approval_channel && <p className="mt-2 text-xs text-titanium-500">Response via {q.approval_channel.replace("_", " ")} {q.responded_at && `on ${formatDate(q.responded_at)}`}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-titanium-400">No quotation yet. Create one after diagnosis.{booking?.quoted_price_paise ? ` Indicative price at booking: ${formatINR(booking.quoted_price_paise)}.` : ""}</p>
            )}
          </Panel>

          {/* Parts */}
          <Panel title="Parts used">
            {parts.data?.length ? (
              <ul className="mb-4 space-y-1.5 text-sm">
                {parts.data.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 text-titanium-300">
                    <span>{(p.inventory as { name: string } | null)?.name} × {p.quantity}</span>
                    <span className="flex items-center gap-3">
                      <span className="tabular">{formatINR(p.unit_price_paise * p.quantity)}</span>
                      <ActionButton size="sm" variant="ghost" action={A.removePart.bind(null, id, p.id)} confirm="Remove this part and return it to stock?">Remove</ActionButton>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mb-4 text-sm text-titanium-500">No parts recorded.</p>
            )}
            {inventory.data?.length ? (
              <ActionForm action={A.addPart.bind(null, id)} submitLabel="Record part" submitVariant="outline" className="grid gap-3 sm:grid-cols-[1fr_5rem_8rem]">
                <NativeSelect name="inventory_id" aria-label="Part" required defaultValue="">
                  <option value="" disabled>Choose a part in stock</option>
                  {inventory.data.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.quantity} in stock)</option>)}
                </NativeSelect>
                <Input name="quantity" type="number" min={1} defaultValue={1} aria-label="Part quantity" />
                <Input name="unit_price" type="number" min={0} placeholder="Price ₹" aria-label="Part price in rupees" required />
              </ActionForm>
            ) : (
              <p className="text-sm text-titanium-500">No parts in stock. <Link href="/admin/inventory" className="text-electric-400 hover:underline">Manage inventory</Link></p>
            )}
          </Panel>

          {/* Photos */}
          <Panel title="Repair photos">
            {photoUrls.length ? (
              <ul className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {photoUrls.map((p) => p.signedUrl && (
                  <li key={p.path} className="relative aspect-square overflow-hidden rounded-md bg-graphite-900">
                    <Image src={p.signedUrl} alt="Repair photo" fill sizes="160px" className="object-cover" unoptimized />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mb-4 text-sm text-titanium-500">No photos yet.</p>
            )}
            <ActionForm action={A.uploadRepairPhoto.bind(null, id)} submitLabel="Upload photo" submitVariant="outline">
              <Input name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/heic" aria-label="Photo file" className="h-auto py-2" required />
              <p className="mt-1.5 text-xs text-titanium-500">Private to staff. JPEG, PNG, WebP or HEIC up to 10 MB.</p>
            </ActionForm>
          </Panel>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <Panel title="Customer">
            {c && (
              <>
                <p className="text-white">{c.full_name}</p>
                <a href={`tel:${c.phone}`} className="text-sm text-electric-400 hover:underline">{formatPhone(c.phone)}</a>
                {c.email && <p className="text-sm text-titanium-300">{c.email}</p>}
                <p className="mt-2 text-xs text-titanium-500">WhatsApp updates: {c.whatsapp_opt_in ? "consented" : "no consent"}</p>
                {isAdmin && <Link href={`/admin/customers/${c.id}`} className="mt-2 inline-block text-sm text-electric-400 hover:underline">Customer history</Link>}
              </>
            )}
          </Panel>

          <Panel title="Technician">
            {isAdmin ? (
              <TechnicianSelect action={A.assignTechnician.bind(null, id)} technicians={techs.data ?? []} current={(job.technicians as { id: string } | null)?.id ?? ""} />
            ) : (
              <p className="text-sm text-titanium-300">{(job.technicians as { display_name: string } | null)?.display_name ?? "Unassigned"}</p>
            )}
          </Panel>

          <Panel title="Check-in">
            <ActionForm action={A.updateIntake.bind(null, id)} submitLabel="Save" submitVariant="outline" resetOnSuccess={false} className="space-y-3">
              <Field id="imei" label="IMEI (last 4 digits)" optional><Input name="imei" inputMode="numeric" maxLength={4} defaultValue={job.imei_last4 ?? ""} /></Field>
              <Field id="condition" label="Condition on receipt" optional><Textarea name="condition" rows={2} defaultValue={job.device_condition_on_receipt ?? ""} /></Field>
              <Field id="accessories" label="Accessories received" optional><Input name="accessories" defaultValue={job.accessories_received ?? ""} /></Field>
            </ActionForm>
          </Panel>

          <Panel title="Notes">
            <ActionForm action={A.addNote.bind(null, id)} submitLabel="Add note" submitVariant="outline">
              <Textarea name="body" rows={3} aria-label="Note" required maxLength={4000} />
              <label className="mt-2 flex items-center gap-2 text-sm text-titanium-300">
                <input type="checkbox" name="visible" className="accent-[var(--color-electric-500)]" /> Visible to the customer
              </label>
            </ActionForm>
            <ul className="mt-5 space-y-3 border-t border-graphite-800 pt-4">
              {notes.data?.map((n) => (
                <li key={n.id} className="text-sm">
                  <p className="whitespace-pre-line text-titanium-200">{n.body}</p>
                  <p className="mt-0.5 text-xs text-titanium-500">
                    {(n.profiles as { full_name: string | null } | null)?.full_name ?? "System"} · {formatDateTime(n.created_at)} ·{" "}
                    {n.is_customer_visible ? <span className="text-electric-300">customer can see</span> : "internal"}
                  </p>
                </li>
              ))}
            </ul>
          </Panel>

          {isAdmin && (
            <Panel title="Invoice and payment">
              {invoices.data?.length ? (
                invoices.data.map((inv) => (
                  <div key={inv.id} className="space-y-3 text-sm">
                    <div className="flex items-center justify-between">
                      <p className="text-white">{inv.number}</p>
                      <span className="flex items-center gap-2"><Badge tone={inv.status === "paid" ? "success" : inv.status === "issued" ? "warning" : "neutral"}>{inv.status}</Badge><a href={`/api/documents/invoice/${inv.id}`} className="text-electric-400 hover:underline">PDF</a></span>
                    </div>
                    <p className="tabular text-titanium-300">Total {formatINR(inv.total_paise)} · paid {formatINR(inv.amount_paid_paise)}</p>
                    {inv.status === "draft" && <ActionButton size="sm" action={A.issueInvoice.bind(null, id, inv.id)}>Issue invoice</ActionButton>}
                    {inv.status === "issued" && (
                      <ActionForm action={A.recordPayment.bind(null, id, inv.id)} submitLabel="Record payment" submitVariant="outline" className="grid grid-cols-2 gap-2">
                        <Input name="amount" type="number" min={1} step="1" defaultValue={(inv.total_paise - inv.amount_paid_paise) / 100} aria-label="Amount in rupees" />
                        <NativeSelect name="method" aria-label="Payment method" defaultValue="cash">
                          <option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option>
                        </NativeSelect>
                      </ActionForm>
                    )}
                  </div>
                ))
              ) : approvedQuote ? (
                <ActionButton action={A.createInvoice.bind(null, id, approvedQuote.id)}>Create invoice from {approvedQuote.number}</ActionButton>
              ) : (
                <p className="text-sm text-titanium-500">An invoice can be created once a quotation is approved.</p>
              )}
            </Panel>
          )}

          {isAdmin && (
            <Panel title="Warranty">
              {warranties.data?.map((w) => (
                <div key={w.id} className="mb-4 text-sm">
                  <p className="text-white">{w.reference} <Badge className="ml-1">{w.status}</Badge></p>
                  <p className="text-titanium-400">{w.coverage} · {formatDate(w.start_date)} to {formatDate(w.end_date)}</p>
                  <WarrantyStatusControl action={A.setWarrantyStatus.bind(null, id, w.id)} current={w.status} />
                </div>
              ))}
              {["ready_for_pickup", "delivered"].includes(job.status) ? (
                <details>
                  <summary className="cursor-pointer text-sm text-electric-400">Issue warranty</summary>
                  <ActionForm action={A.issueWarranty.bind(null, id)} submitLabel="Issue warranty" className="mt-3 space-y-3">
                    <Field id="days" label="Length (days)"><Input name="days" type="number" min={1} max={3650} required /></Field>
                    <Field id="coverage" label="Coverage"><Input name="coverage" placeholder="e.g. Replaced display: manufacturing defects" required /></Field>
                    <Field id="terms" label="Terms"><Textarea name="terms" rows={4} placeholder="What is and isn't covered (e.g. physical or liquid damage after repair)." required /></Field>
                  </ActionForm>
                </details>
              ) : (
                <p className="text-sm text-titanium-500">Available once the repair is ready for pickup.</p>
              )}
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
