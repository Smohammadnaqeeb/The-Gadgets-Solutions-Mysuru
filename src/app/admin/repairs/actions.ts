"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { check, runStaffAction, type ActionResult } from "@/lib/admin/action";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendWhatsAppTemplate } from "@/lib/notifications";
import { serverEnv } from "@/lib/env.server";
import { REPAIR_STAGES } from "@/lib/tracking/types";
import { detectImageType } from "@/lib/security/file-validation";
import type { Database } from "@/types/database";

type RepairStatus = Database["public"]["Enums"]["repair_status"];
const STATUSES = [...REPAIR_STAGES.map((s) => s.status), "cancelled"] as unknown as [RepairStatus, ...RepairStatus[]];
const uuid = z.uuid();
const rupeesToPaise = (v: unknown) => Math.round(Number(v) * 100);
const done = (jobId: string, message: string): ActionResult => {
  revalidatePath(`/admin/repairs/${jobId}`);
  revalidatePath("/admin/repairs");
  return { ok: true, message };
};

// --------------------------------------------------------------------------- status
export async function updateRepairStatus(jobId: string, fd: FormData): Promise<ActionResult> {
  const parsed = z
    .object({
      status: z.enum(STATUSES),
      customerNote: z.string().trim().max(500).optional(),
      expected: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
    })
    .safeParse({ status: fd.get("status"), customerNote: fd.get("customerNote") || undefined, expected: fd.get("expected") ?? "" });
  if (!uuid.safeParse(jobId).success || !parsed.success) return { ok: false, message: "Check the status form." };
  const v = parsed.data;

  return runStaffAction("staff", async ({ supabase }) => {
    const { data: before } = check(await supabase.from("repair_jobs").select("status").eq("id", jobId).single());
    check(
      await supabase
        .from("repair_jobs")
        .update({ status: v.status, expected_completion_date: v.expected || null })
        .eq("id", jobId),
    );
    if (v.customerNote && before.status !== v.status) {
      // Attach the note to the history row the trigger just created.
      const { data: h } = await supabase
        .from("repair_status_history")
        .select("id")
        .eq("repair_job_id", jobId)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();
      if (h) check(await supabase.from("repair_status_history").update({ customer_note: v.customerNote }).eq("id", h.id));
    }
    if (before.status !== v.status) after(() => notifyStatus(jobId, v.status));
    return done(jobId, "Repair updated.");
  });
}

/** WhatsApp status update (consent + configuration checked inside). */
async function notifyStatus(jobId: string, status: RepairStatus) {
  if (!["quotation_sent", "ready_for_pickup", "delivered", "repair_in_progress", "device_received"].includes(status)) return;
  const admin = createAdminClient();
  const { data } = await admin
    .from("repair_jobs")
    .select("reference, customers(full_name, phone, whatsapp_opt_in)")
    .eq("id", jobId)
    .single();
  const c = data?.customers as { full_name: string; phone: string; whatsapp_opt_in: boolean } | null;
  if (!data || !c) return;
  const label = REPAIR_STAGES.find((s) => s.status === status)?.label ?? status;
  await sendWhatsAppTemplate({
    to: c.phone,
    templateName: serverEnv().WHATSAPP_TEMPLATE_STATUS_UPDATE,
    bodyParams: [c.full_name, data.reference, label],
    consent: c.whatsapp_opt_in,
    template: `status_${status}`,
    repairJobId: jobId,
  });
}

export async function assignTechnician(jobId: string, technicianId: string | null): Promise<ActionResult> {
  if (!uuid.safeParse(jobId).success || (technicianId && !uuid.safeParse(technicianId).success)) return { ok: false, message: "Invalid input." };
  return runStaffAction("admin", async ({ supabase }) => {
    check(await supabase.from("repair_jobs").update({ technician_id: technicianId }).eq("id", jobId));
    return done(jobId, technicianId ? "Technician assigned." : "Technician unassigned.");
  });
}

export async function updateIntake(jobId: string, fd: FormData): Promise<ActionResult> {
  const parsed = z
    .object({
      imei: z.string().regex(/^\d{4}$/).optional().or(z.literal("")),
      condition: z.string().trim().max(1000).optional(),
      accessories: z.string().trim().max(300).optional(),
    })
    .safeParse({ imei: fd.get("imei") ?? "", condition: fd.get("condition") ?? "", accessories: fd.get("accessories") ?? "" });
  if (!parsed.success) return { ok: false, message: "IMEI must be the last 4 digits." };
  return runStaffAction("staff", async ({ supabase }) => {
    check(
      await supabase
        .from("repair_jobs")
        .update({ imei_last4: parsed.data.imei || null, device_condition_on_receipt: parsed.data.condition || null, accessories_received: parsed.data.accessories || null })
        .eq("id", jobId),
    );
    return done(jobId, "Check-in details saved.");
  });
}

// --------------------------------------------------------------------------- notes
export async function addNote(jobId: string, fd: FormData): Promise<ActionResult> {
  const body = String(fd.get("body") ?? "").trim();
  const visible = fd.get("visible") === "on";
  if (!body || body.length > 4000) return { ok: false, message: "Write a note (up to 4000 characters)." };
  return runStaffAction("staff", async ({ supabase, user }) => {
    check(await supabase.from("repair_notes").insert({ repair_job_id: jobId, body, is_customer_visible: visible, author_id: user.id }));
    return done(jobId, visible ? "Note shared with the customer." : "Internal note added.");
  });
}

// --------------------------------------------------------------------------- diagnosis
export async function saveDiagnosis(jobId: string, fd: FormData): Promise<ActionResult> {
  const parsed = z
    .object({
      reported_issue: z.string().trim().min(3).max(2000),
      inspection_findings: z.string().trim().min(3).max(4000),
      physical_condition: z.string().trim().max(2000).optional(),
      recommended_repairs: z.string().trim().max(2000).optional(),
      parts_required: z.string().trim().max(2000).optional(),
      estimated_cost: z.string().optional(),
      expected_completion_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
      technician_notes: z.string().trim().max(4000).optional(),
      customer_summary: z.string().trim().max(1000).optional(),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, message: "Reported issue and findings are required." };
  const v = parsed.data;
  const cost = v.estimated_cost ? rupeesToPaise(v.estimated_cost) : null;
  if (cost !== null && (!Number.isFinite(cost) || cost < 0)) return { ok: false, message: "Enter a valid estimated cost." };

  return runStaffAction("staff", async ({ supabase, user }) => {
    const { data: job } = check(await supabase.from("repair_jobs").select("technician_id").eq("id", jobId).single());
    check(
      await supabase.from("diagnosis_reports").insert({
        repair_job_id: jobId,
        technician_id: job.technician_id,
        reported_issue: v.reported_issue,
        inspection_findings: v.inspection_findings,
        physical_condition: v.physical_condition || null,
        recommended_repairs: v.recommended_repairs || null,
        parts_required: v.parts_required || null,
        estimated_cost_paise: cost,
        expected_completion_date: v.expected_completion_date || null,
        technician_notes: v.technician_notes || null,
        customer_summary: v.customer_summary || null,
        created_by: user.id,
      }),
    );
    return done(jobId, "Diagnosis report saved.");
  });
}

// --------------------------------------------------------------------------- parts
export async function addPart(jobId: string, fd: FormData): Promise<ActionResult> {
  const parsed = z
    .object({ inventory_id: uuid, quantity: z.coerce.number().int().min(1).max(50), unit_price: z.coerce.number().min(0).max(1_000_000) })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, message: "Choose a part and quantity." };
  return runStaffAction("staff", async ({ supabase, user }) => {
    check(
      await supabase.from("repair_parts").insert({
        repair_job_id: jobId,
        inventory_id: parsed.data.inventory_id,
        quantity: parsed.data.quantity,
        unit_price_paise: rupeesToPaise(parsed.data.unit_price),
        added_by: user.id,
      }),
    );
    return done(jobId, "Part recorded and stock updated.");
  });
}

export async function removePart(jobId: string, partId: string): Promise<ActionResult> {
  if (!uuid.safeParse(partId).success) return { ok: false, message: "Invalid part." };
  return runStaffAction("staff", async ({ supabase }) => {
    check(await supabase.from("repair_parts").delete().eq("id", partId).eq("repair_job_id", jobId));
    return done(jobId, "Part removed and returned to stock.");
  });
}

// --------------------------------------------------------------------------- quotations
export async function createQuotation(jobId: string): Promise<ActionResult> {
  return runStaffAction("staff", async ({ supabase, user }) => {
    const { data: number } = check(await supabase.rpc("next_document_number", { p_doc_type: "quotation" }));
    check(await supabase.from("quotations").insert({ number: number as string, repair_job_id: jobId, created_by: user.id }));
    return done(jobId, "Draft quotation created.");
  });
}

export async function addQuotationItem(jobId: string, quotationId: string, fd: FormData): Promise<ActionResult> {
  const parsed = z
    .object({ description: z.string().trim().min(2).max(200), quantity: z.coerce.number().int().min(1).max(50), unit_price: z.coerce.number().min(0).max(1_000_000) })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, message: "Enter a description, quantity and price." };
  return runStaffAction("staff", async ({ supabase }) => {
    const { count } = await supabase.from("quotation_items").select("id", { count: "exact", head: true }).eq("quotation_id", quotationId);
    check(
      await supabase.from("quotation_items").insert({
        quotation_id: quotationId,
        description: parsed.data.description,
        quantity: parsed.data.quantity,
        unit_price_paise: rupeesToPaise(parsed.data.unit_price),
        sort_order: count ?? 0,
      }),
    );
    return done(jobId, "Line added.");
  });
}

export async function removeQuotationItem(jobId: string, itemId: string): Promise<ActionResult> {
  return runStaffAction("staff", async ({ supabase }) => {
    check(await supabase.from("quotation_items").delete().eq("id", itemId));
    return done(jobId, "Line removed.");
  });
}

export async function sendQuotation(jobId: string, quotationId: string, validDays: number): Promise<ActionResult> {
  const days = Math.min(Math.max(Math.round(validDays) || 7, 1), 60);
  return runStaffAction("staff", async ({ supabase }) => {
    const { data: q } = check(await supabase.from("quotations").select("total_paise, status").eq("id", quotationId).single());
    if (q.status !== "draft") return { ok: false, message: "Only draft quotations can be sent." };
    if (q.total_paise <= 0) return { ok: false, message: "Add at least one priced line first." };
    const validUntil = new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
    check(await supabase.from("quotations").update({ status: "sent", sent_at: new Date().toISOString(), valid_until: validUntil }).eq("id", quotationId));
    check(await supabase.from("repair_jobs").update({ status: "awaiting_approval" }).eq("id", jobId));
    after(() => notifyStatus(jobId, "quotation_sent"));
    return done(jobId, "Quotation sent. The customer can approve it in their account or tell the shop.");
  });
}

export async function recordQuotationResponse(jobId: string, quotationId: string, approve: boolean, channel: string): Promise<ActionResult> {
  if (!["phone", "in_person", "whatsapp"].includes(channel)) return { ok: false, message: "Choose how the customer responded." };
  return runStaffAction("admin", async ({ supabase, user }) => {
    check(
      await supabase
        .from("quotations")
        .update({ status: approve ? "approved" : "rejected", responded_at: new Date().toISOString(), approval_channel: channel, approved_by_staff: user.id })
        .eq("id", quotationId)
        .eq("status", "sent"),
    );
    return done(jobId, approve ? "Approval recorded." : "Rejection recorded.");
  });
}

// --------------------------------------------------------------------------- invoices & payments
export async function createInvoice(jobId: string, quotationId: string): Promise<ActionResult> {
  return runStaffAction("admin", async ({ supabase }) => {
    check(await supabase.rpc("create_invoice_from_quotation", { p_quotation_id: quotationId }));
    return done(jobId, "Draft invoice created from the approved quotation.");
  });
}

export async function issueInvoice(jobId: string, invoiceId: string): Promise<ActionResult> {
  return runStaffAction("admin", async ({ supabase }) => {
    check(await supabase.from("invoices").update({ status: "issued", issued_at: new Date().toISOString() }).eq("id", invoiceId).eq("status", "draft"));
    return done(jobId, "Invoice issued.");
  });
}

export async function recordPayment(jobId: string, invoiceId: string, fd: FormData): Promise<ActionResult> {
  const parsed = z
    .object({ amount: z.coerce.number().positive().max(1_000_000), method: z.enum(["cash", "upi", "card", "bank_transfer"]) })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, message: "Enter the amount and method." };
  return runStaffAction("admin", async ({ supabase, user }) => {
    const { data: inv } = check(await supabase.from("invoices").select("customer_id, status, total_paise, amount_paid_paise").eq("id", invoiceId).single());
    if (inv.status === "draft" || inv.status === "void") return { ok: false, message: "Issue the invoice before recording payment." };
    const amount = rupeesToPaise(parsed.data.amount);
    if (amount > inv.total_paise - inv.amount_paid_paise) return { ok: false, message: "That's more than the balance due." };
    check(
      await supabase.from("payments").insert({
        invoice_id: invoiceId,
        repair_job_id: jobId,
        customer_id: inv.customer_id,
        amount_paise: amount,
        method: parsed.data.method,
        status: "captured",
        captured_at: new Date().toISOString(),
        recorded_by: user.id,
        purpose: "invoice",
      }),
    );
    return done(jobId, "Payment recorded.");
  });
}

// --------------------------------------------------------------------------- warranty
export async function issueWarranty(jobId: string, fd: FormData): Promise<ActionResult> {
  const parsed = z
    .object({ days: z.coerce.number().int().min(1).max(3650), coverage: z.string().trim().min(3).max(300), terms: z.string().trim().min(10).max(4000) })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, message: "Enter warranty length, coverage and terms." };
  return runStaffAction("admin", async ({ supabase }) => {
    check(await supabase.rpc("issue_warranty", { p_job_id: jobId, p_days: parsed.data.days, p_coverage: parsed.data.coverage, p_terms: parsed.data.terms }));
    return done(jobId, "Warranty issued.");
  });
}

export async function setWarrantyStatus(jobId: string, warrantyId: string, status: "active" | "claimed" | "void", note: string): Promise<ActionResult> {
  return runStaffAction("admin", async ({ supabase }) => {
    check(await supabase.from("warranties").update({ status, status_note: note.slice(0, 500) || null }).eq("id", warrantyId));
    return done(jobId, "Warranty updated.");
  });
}

// --------------------------------------------------------------------------- photos
const MAX_PHOTO = 10 * 1024 * 1024;

export async function uploadRepairPhoto(jobId: string, fd: FormData): Promise<ActionResult> {
  const file = fd.get("photo");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Choose a photo." };
  if (file.size > MAX_PHOTO) return { ok: false, message: "Photos must be under 10 MB." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectImageType(bytes);
  if (!type || !["image/jpeg", "image/png", "image/webp", "image/heic"].includes(type.mime)) {
    return { ok: false, message: "Only JPEG, PNG, WebP or HEIC photos are accepted." };
  }
  return runStaffAction("staff", async ({ supabase }) => {
    const path = `${jobId}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${type.ext}`;
    check(await supabase.storage.from("repair-photos").upload(path, bytes, { contentType: type.mime, upsert: false }));
    return done(jobId, "Photo uploaded.");
  });
}
