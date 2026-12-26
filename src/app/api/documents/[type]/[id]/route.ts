import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth/session";
import { getBusinessSettings } from "@/lib/business/settings";
import { buildPdf, type DocSpec } from "@/lib/documents/pdf";
import { formatDate, formatINR, deviceName, formatOpeningHours } from "@/lib/format";
import { formatPhone } from "@/lib/validations/phone";

type Ctx = { params: Promise<{ type: string; id: string }> };

/**
 * GET /api/documents/:type/:id → PDF. Records are fetched with the caller's
 * own session (RLS): customers get only their own non-draft documents,
 * technicians only assigned jobs, admins everything. Nothing is fetched with
 * the service role here.
 */
export async function GET(_req: Request, { params }: Ctx) {
  const { type, id } = await params;
  if (!["quotation", "invoice", "diagnosis"].includes(type) || !z.uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in to download documents." }, { status: 401 });

  const supabase = await createClient();
  const settings = await getBusinessSettings();
  const { profile, contact } = settings;
  const openingHours = formatOpeningHours(settings.hours).map((h) => `${h.days}, ${h.time}`).join("; ");
  const businessLines = [
    contact.address ?? `${profile.city}, ${profile.region}`,
    [contact.phone ? `Phone ${formatPhone(contact.phone)}` : null, contact.email].filter(Boolean).join("  |  ") || "Contact details not yet published",
    ...(openingHours ? [`Open ${openingHours}`] : []),
  ];
  const base = { businessName: profile.name, businessLines, watermark: settings.demoMode ? "DEMO" : undefined };

  let spec: DocSpec | null = null;

  if (type === "quotation") {
    const { data: q } = await supabase
      .from("quotations")
      .select("*, quotation_items(*), repair_jobs(reference, device_label, phone_models(name, phone_brands(name)), customers(full_name, phone))")
      .eq("id", id)
      .maybeSingle();
    if (q) {
      const job = q.repair_jobs as unknown as {
        reference: string;
        device_label: string | null;
        phone_models: { name: string; phone_brands: { name: string } | null } | null;
        customers: { full_name: string; phone: string } | null;
      };
      spec = {
        ...base,
        title: "Quotation",
        number: q.number,
        meta: [
          ["Date", formatDate(q.created_at)],
          ["Valid until", q.valid_until ? formatDate(q.valid_until) : "-"],
          ["Repair reference", job?.reference ?? "-"],
          ["Customer", job?.customers ? `${job.customers.full_name}, ${formatPhone(job.customers.phone)}` : "-"],
          ["Device", job?.phone_models ? deviceName(job.phone_models.phone_brands?.name, job.phone_models.name) : (job?.device_label ?? "-")],
          ["Status", q.status],
        ],
        sections: q.notes ? [{ heading: "Notes", body: q.notes }] : [],
        lines: [...(q.quotation_items ?? [])]
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((i) => ({ description: i.description, quantity: i.quantity, amount: formatINR(i.line_total_paise) })),
        totals: [
          ["Subtotal", formatINR(q.subtotal_paise)],
          ...(q.tax_paise ? [["Tax", formatINR(q.tax_paise)] as [string, string]] : []),
          ...(q.discount_paise ? [["Discount", `-${formatINR(q.discount_paise)}`] as [string, string]] : []),
          ["Total", formatINR(q.total_paise)],
        ],
        footer: [
          "This quotation is based on the technician's inspection. Work starts only after you approve it.",
          "If further faults are found during the repair, you will be contacted before any additional work.",
        ],
      };
    }
  } else if (type === "invoice") {
    const { data: inv } = await supabase
      .from("invoices")
      .select("*, customers(full_name, phone), repair_jobs(reference)")
      .eq("id", id)
      .maybeSingle();
    if (inv) {
      const items = (inv.line_items as { description: string; quantity: number; line_total_paise: number }[]) ?? [];
      const c = inv.customers as { full_name: string; phone: string } | null;
      spec = {
        ...base,
        title: "Invoice",
        number: inv.number,
        meta: [
          ["Issued", inv.issued_at ? formatDate(inv.issued_at) : "Draft"],
          ["Repair reference", (inv.repair_jobs as { reference: string } | null)?.reference ?? "-"],
          ["Customer", c ? `${c.full_name}, ${formatPhone(c.phone)}` : "-"],
          ["Status", inv.status],
        ],
        lines: items.map((i) => ({ description: i.description, quantity: i.quantity, amount: formatINR(i.line_total_paise) })),
        totals: [
          ["Subtotal", formatINR(inv.subtotal_paise)],
          ...(inv.tax_paise ? [["Tax", formatINR(inv.tax_paise)] as [string, string]] : []),
          ...(inv.discount_paise ? [["Discount", `-${formatINR(inv.discount_paise)}`] as [string, string]] : []),
          ["Paid", formatINR(inv.amount_paid_paise)],
          ["Balance due", formatINR(Math.max(inv.total_paise - inv.amount_paid_paise, 0))],
        ],
        footer: ["Thank you for your business.", inv.notes ?? ""].filter(Boolean),
      };
    }
  } else if (type === "diagnosis") {
    // Staff-only document (contains internal technician notes).
    if (user.role === "customer") return NextResponse.json({ error: "Not found" }, { status: 404 });
    const { data: d } = await supabase
      .from("diagnosis_reports")
      .select("*, repair_jobs(reference, device_label, phone_models(name, phone_brands(name)), customers(full_name, phone)), technicians(display_name)")
      .eq("id", id)
      .maybeSingle();
    if (d) {
      const job = d.repair_jobs as unknown as {
        reference: string;
        device_label: string | null;
        phone_models: { name: string; phone_brands: { name: string } | null } | null;
        customers: { full_name: string; phone: string } | null;
      };
      spec = {
        ...base,
        title: "Diagnosis report",
        number: job?.reference ?? d.id.slice(0, 8),
        meta: [
          ["Date", formatDate(d.created_at)],
          ["Customer", job?.customers ? `${job.customers.full_name}, ${formatPhone(job.customers.phone)}` : "-"],
          ["Device", job?.phone_models ? deviceName(job.phone_models.phone_brands?.name, job.phone_models.name) : (job?.device_label ?? "-")],
          ["Technician", (d.technicians as { display_name: string } | null)?.display_name ?? "-"],
          ["Estimated cost", d.estimated_cost_paise !== null ? formatINR(d.estimated_cost_paise) : "-"],
          ["Expected completion", d.expected_completion_date ? formatDate(d.expected_completion_date) : "-"],
        ],
        sections: [
          { heading: "Reported issue", body: d.reported_issue },
          { heading: "Inspection findings", body: d.inspection_findings },
          { heading: "Physical condition", body: d.physical_condition ?? "" },
          { heading: "Recommended repairs", body: d.recommended_repairs ?? "" },
          { heading: "Parts required", body: d.parts_required ?? "" },
          { heading: "Technician notes (internal)", body: d.technician_notes ?? "" },
        ],
        footer: ["Internal document. Findings are based on inspection at the time of diagnosis."],
      };
    }
  }

  if (!spec) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const bytes = await buildPdf(spec);
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${spec.number}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
