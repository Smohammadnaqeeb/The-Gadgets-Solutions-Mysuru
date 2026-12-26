"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { check, runStaffAction, type ActionResult } from "@/lib/admin/action";
import { detectImageType } from "@/lib/security/file-validation";
import { requireAdmin } from "@/lib/auth/session";
import type { Json } from "@/types/database";

const paise = (v: FormDataEntryValue | null) => Math.round(Number(v || 0) * 100);
const str = (v: FormDataEntryValue | null, max = 500) => String(v ?? "").trim().slice(0, max);

// --------------------------------------------------------------------------- inventory
export async function saveInventoryItem(fd: FormData): Promise<ActionResult> {
  const id = fd.get("id") ? String(fd.get("id")) : null;
  const parsed = z
    .object({
      sku: z.string().trim().min(2).max(40),
      name: z.string().trim().min(2).max(120),
      category: z.string().trim().min(2).max(40),
      part_grade: z.enum(["original", "oem", "premium", "compatible", "refurbished", "not_applicable"]),
      purchase_cost_paise: z.number().int().min(0),
      selling_price_paise: z.number().int().min(0),
      min_stock: z.number().int().min(0).max(10_000),
      supplier: z.string().max(120).nullable(),
    })
    .safeParse({
      sku: fd.get("sku"),
      name: fd.get("name"),
      category: fd.get("category"),
      part_grade: fd.get("part_grade"),
      purchase_cost_paise: paise(fd.get("purchase_cost")),
      selling_price_paise: paise(fd.get("selling_price")),
      min_stock: Number(fd.get("min_stock") || 0),
      supplier: str(fd.get("supplier"), 120) || null,
    });
  if (!parsed.success) return { ok: false, message: `${parsed.error.issues[0].path.join(".")}: ${parsed.error.issues[0].message}` };
  const models = fd.getAll("models").map(String).filter((m) => z.uuid().safeParse(m).success);
  const initialQty = Number(fd.get("initial_quantity") || 0);

  return runStaffAction("admin", async ({ supabase, user }) => {
    let itemId = id;
    if (id) check(await supabase.from("inventory").update({ ...parsed.data, is_demo: false }).eq("id", id));
    else {
      const { data } = check(await supabase.from("inventory").insert({ ...parsed.data, is_demo: false }).select("id").single());
      itemId = data.id;
      if (Number.isInteger(initialQty) && initialQty > 0) {
        check(await supabase.from("inventory_transactions").insert({ inventory_id: itemId, quantity_change: initialQty, reason: "purchase", unit_cost_paise: parsed.data.purchase_cost_paise, note: "Opening stock", created_by: user.id }));
      }
    }
    check(await supabase.from("inventory_compatible_models").delete().eq("inventory_id", itemId!));
    if (models.length) check(await supabase.from("inventory_compatible_models").insert(models.map((model_id) => ({ inventory_id: itemId!, model_id }))));
    revalidatePath("/admin/inventory");
    return { ok: true, message: id ? "Part saved." : "Part added." };
  });
}

export async function adjustStock(itemId: string, fd: FormData): Promise<ActionResult> {
  const parsed = z
    .object({ change: z.number().int().refine((n) => n !== 0, "Enter a non-zero quantity"), reason: z.enum(["purchase", "adjustment", "damaged", "supplier_return"]), note: z.string().max(300) })
    .safeParse({ change: Number(fd.get("change")), reason: fd.get("reason"), note: str(fd.get("note"), 300) });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const v = parsed.data;
  const change = v.reason === "damaged" || v.reason === "supplier_return" ? -Math.abs(v.change) : v.reason === "purchase" ? Math.abs(v.change) : v.change;
  return runStaffAction("admin", async ({ supabase, user }) => {
    check(await supabase.from("inventory_transactions").insert({ inventory_id: itemId, quantity_change: change, reason: v.reason, note: v.note || null, created_by: user.id }));
    revalidatePath("/admin/inventory");
    return { ok: true, message: `Stock ${change > 0 ? "increased" : "reduced"} by ${Math.abs(change)}.` };
  });
}

// --------------------------------------------------------------------------- enquiries
export async function setEnquiryStatus(id: string, status: "in_progress" | "responded" | "closed"): Promise<ActionResult> {
  return runStaffAction("admin", async ({ supabase, user }) => {
    check(await supabase.from("contact_enquiries").update({ status, handled_by: user.id }).eq("id", id));
    revalidatePath("/admin/enquiries");
    return { ok: true, message: "Enquiry updated." };
  });
}

// --------------------------------------------------------------------------- reviews & FAQs
export async function saveReview(fd: FormData): Promise<ActionResult> {
  const parsed = z
    .object({
      author_name: z.string().trim().min(1).max(80),
      rating: z.number().int().min(1).max(5),
      body: z.string().trim().max(2000),
      review_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
      source: z.enum(["google", "manual"]),
      source_url: z.url().nullable(),
    })
    .safeParse({
      author_name: fd.get("author_name"),
      rating: Number(fd.get("rating")),
      body: fd.get("body") ?? "",
      review_date: str(fd.get("review_date")) || null,
      source: fd.get("source"),
      source_url: str(fd.get("source_url")) || null,
    });
  if (!parsed.success) return { ok: false, message: `${parsed.error.issues[0].path.join(".")}: ${parsed.error.issues[0].message}` };
  if (fd.get("genuine") !== "on") return { ok: false, message: "Confirm that this is a genuine customer review." };
  return runStaffAction("admin", async ({ supabase, user }) => {
    check(await supabase.from("reviews").insert({ ...parsed.data, is_published: fd.get("publish") === "on", created_by: user.id }));
    revalidatePath("/admin/content");
    revalidatePath("/");
    revalidatePath("/reviews");
    return { ok: true, message: "Review saved." };
  });
}

export async function toggleReview(id: string, published: boolean): Promise<ActionResult> {
  return runStaffAction("admin", async ({ supabase }) => {
    check(await supabase.from("reviews").update({ is_published: published }).eq("id", id));
    revalidatePath("/admin/content");
    revalidatePath("/");
    revalidatePath("/reviews");
    return { ok: true, message: published ? "Review published." : "Review hidden." };
  });
}

export async function saveFaq(fd: FormData): Promise<ActionResult> {
  const id = fd.get("id") ? String(fd.get("id")) : null;
  const parsed = z
    .object({ question: z.string().trim().min(5).max(200), answer: z.string().trim().min(5).max(2000), category: z.string().trim().max(40), service_id: z.uuid().nullable(), sort_order: z.number().int().min(0) })
    .safeParse({ question: fd.get("question"), answer: fd.get("answer"), category: str(fd.get("category"), 40) || "general", service_id: str(fd.get("service_id")) || null, sort_order: Number(fd.get("sort_order") || 0) });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  return runStaffAction("admin", async ({ supabase }) => {
    const row = { ...parsed.data, is_published: fd.get("is_published") === "on", is_demo: false };
    if (id) check(await supabase.from("faqs").update(row).eq("id", id));
    else check(await supabase.from("faqs").insert(row));
    revalidatePath("/admin/content");
    revalidatePath("/");
    revalidatePath("/services/[slug]", "page");
    return { ok: true, message: "FAQ saved." };
  });
}

export async function deleteFaq(id: string): Promise<ActionResult> {
  return runStaffAction("admin", async ({ supabase }) => {
    check(await supabase.from("faqs").delete().eq("id", id));
    revalidatePath("/admin/content");
    revalidatePath("/");
    return { ok: true, message: "FAQ deleted." };
  });
}

// --------------------------------------------------------------------------- gallery
async function uploadPublicImage(supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>, file: FormDataEntryValue | null, prefix: string, folder = prefix === "logo" ? "branding" : "gallery") {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > 5 * 1024 * 1024) throw new Error("Images must be under 5 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const t = detectImageType(bytes);
  if (!t || !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(t.mime)) throw new Error("Use a JPEG, PNG, WebP or AVIF image.");
  const path = `${folder}/${prefix}-${Date.now()}-${crypto.randomUUID().slice(0, 6)}.${t.ext}`;
  check(await supabase.storage.from("public-media").upload(path, bytes, { contentType: t.mime }));
  return path;
}

export async function saveGalleryItem(fd: FormData): Promise<ActionResult> {
  const title = str(fd.get("title"), 120);
  if (title.length < 3) return { ok: false, message: "Give the repair a title." };
  if (fd.get("genuine") !== "on") return { ok: false, message: "Confirm these are photos of a real repair." };
  return runStaffAction("admin", async ({ supabase, user }) => {
    const before_path = await uploadPublicImage(supabase, fd.get("before"), "before");
    const after_path = await uploadPublicImage(supabase, fd.get("after"), "after");
    if (!before_path && !after_path) return { ok: false, message: "Upload at least one photo." };
    check(
      await supabase.from("gallery_images").insert({
        title,
        problem: str(fd.get("problem"), 200) || null,
        result: str(fd.get("result"), 200) || null,
        description: str(fd.get("description"), 1000) || null,
        model_id: str(fd.get("model_id")) || null,
        service_id: str(fd.get("service_id")) || null,
        before_path,
        after_path,
        is_published: fd.get("publish") === "on",
        created_by: user.id,
      }),
    );
    revalidatePath("/admin/gallery");
    revalidatePath("/our-work");
    revalidatePath("/");
    return { ok: true, message: "Gallery item saved." };
  });
}

export async function toggleGalleryItem(id: string, published: boolean): Promise<ActionResult> {
  return runStaffAction("admin", async ({ supabase }) => {
    check(await supabase.from("gallery_images").update({ is_published: published }).eq("id", id));
    revalidatePath("/admin/gallery");
    revalidatePath("/our-work");
    revalidatePath("/");
    return { ok: true, message: published ? "Published." : "Hidden." };
  });
}

// --------------------------------------------------------------------------- team
/** Grants a role to an existing account by email. Admin grants need an owner. */
export async function grantStaff(fd: FormData): Promise<ActionResult> {
  const user = await requireAdmin();
  const email = str(fd.get("email"), 254).toLowerCase();
  const role = String(fd.get("role"));
  const displayName = str(fd.get("display_name"), 80);
  if (!z.email().safeParse(email).success) return { ok: false, message: "Enter the person's account email." };
  if (!["technician", "admin"].includes(role)) return { ok: false, message: "Choose a role." };

  return runStaffAction("admin", async ({ supabase }) => {
    if (role === "admin") {
      const { data: isOwner } = await supabase.rpc("is_owner");
      if (!isOwner) return { ok: false, message: "Only an owner can add administrators." };
    }
    // Look up a CONFIRMED sign-in email (auth.users), never the user-editable profile.
    const { data: profileId } = await supabase.rpc("find_confirmed_user", { p_email: email });
    const profile = profileId ? { id: profileId as string } : null;
    if (!profile) return { ok: false, message: "No confirmed account with that email. Ask them to create an account and confirm their email first." };
    if (profile.id === user.id && role === "technician") return { ok: false, message: "You're already an administrator." };
    if (role === "admin") check(await supabase.from("administrators").upsert({ profile_id: profile.id, is_active: true, created_by: user.id }, { onConflict: "profile_id" }));
    else check(await supabase.from("technicians").upsert({ profile_id: profile.id, display_name: displayName || email.split("@")[0], is_active: true }, { onConflict: "profile_id" }));
    revalidatePath("/admin/team");
    return { ok: true, message: `${email} added as ${role}.` };
  });
}

export async function setTechnicianActive(id: string, active: boolean): Promise<ActionResult> {
  return runStaffAction("admin", async ({ supabase }) => {
    check(await supabase.from("technicians").update({ is_active: active }).eq("id", id));
    revalidatePath("/admin/team");
    return { ok: true, message: active ? "Technician re-activated." : "Technician deactivated." };
  });
}

export async function setAdminActive(profileId: string, active: boolean): Promise<ActionResult> {
  const me = await requireAdmin();
  if (profileId === me.id) return { ok: false, message: "You can't change your own access." };
  return runStaffAction("admin", async ({ supabase }) => {
    check(await supabase.from("administrators").update({ is_active: active }).eq("profile_id", profileId));
    revalidatePath("/admin/team");
    return { ok: true, message: active ? "Administrator re-activated." : "Administrator access removed." };
  });
}

// --------------------------------------------------------------------------- settings
const hoursSchema = z
  .array(z.object({ day: z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun"]), open: z.string().regex(/^\d{2}:\d{2}$/), close: z.string().regex(/^\d{2}:\d{2}$/) }))
  .max(7);

export async function saveSettings(fd: FormData): Promise<ActionResult> {
  const nullable = (k: string, max = 300) => str(fd.get(k), max) || null;
  const num = (k: string) => (fd.get(k) ? Number(fd.get(k)) : null);
  const profile = {
    name: str(fd.get("name"), 80) || "The Gadgets Solutions",
    name_verified: fd.get("name_verified") === "on",
    tagline: str(fd.get("tagline"), 120),
    city: str(fd.get("city"), 60) || "Mysuru",
    region: str(fd.get("region"), 60) || "Karnataka",
    country: "IN",
    postal_code: nullable("postal_code", 12),
    founded_year: num("founded_year"),
    description: nullable("description", 4000),
  };
  const contact = {
    phone: nullable("phone", 20),
    whatsapp: nullable("whatsapp", 20),
    email: nullable("email", 254),
    address: nullable("address", 300),
    maps_url: nullable("maps_url", 500),
    maps_embed_url: nullable("maps_embed_url", 1000),
    google_place_id: nullable("google_place_id", 100),
    google_profile_url: nullable("google_profile_url", 500),
    latitude: num("latitude"),
    longitude: num("longitude"),
  };
  for (const u of [contact.maps_url, contact.google_profile_url, contact.maps_embed_url]) {
    if (u && !/^https:\/\//.test(u)) return { ok: false, message: "Links must start with https://" };
  }
  if (contact.maps_embed_url && !/^https:\/\/(www\.)?google\.com\/maps\/embed/.test(contact.maps_embed_url)) {
    return { ok: false, message: "The map embed link must be a Google Maps embed URL (https://www.google.com/maps/embed?...)." };
  }
  if (contact.email && !z.email().safeParse(contact.email).success) return { ok: false, message: "Enter a valid email." };

  // Stored as [] / "" when unknown: the column is NOT NULL and the mapper treats empties as unset.
  let hours: Json = [];
  const hoursRaw = str(fd.get("hours"), 2000);
  if (hoursRaw) {
    // One line per day: "mon 10:00-20:00"
    const parsedLines = hoursRaw.split("\n").map((l) => l.trim().toLowerCase()).filter(Boolean).map((l) => {
      const m = l.match(/^(mon|tue|wed|thu|fri|sat|sun)\s+(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})$/);
      return m ? { day: m[1], open: m[2], close: m[3] } : null;
    });
    if (parsedLines.some((x) => !x)) return { ok: false, message: "Opening hours: use one line per day like “mon 10:00-20:00”." };
    const h = hoursSchema.safeParse(parsedLines);
    if (!h.success) return { ok: false, message: "Opening hours are invalid." };
    hours = h.data;
  }

  const slots = str(fd.get("time_slots"), 2000)
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 12)
    .map((label, i) => ({ id: `slot-${i + 1}`, label }));

  const features = {
    pickup_enabled: fd.get("pickup_enabled") === "on",
    online_payments_enabled: fd.get("online_payments_enabled") === "on",
    whatsapp_enabled: fd.get("whatsapp_enabled") === "on",
    ai_assistant_enabled: fd.get("ai_assistant_enabled") === "on",
    customer_accounts_enabled: fd.get("customer_accounts_enabled") === "on",
  };

  return runStaffAction("admin", async ({ supabase, user }) => {
    // Logo: upload replaces, tick "remove" to go back to the text wordmark.
    const logoUpload = await uploadPublicImage(supabase, fd.get("logo"), "logo");
    const logoRows: { key: string; value: NonNullable<Json>; is_public: boolean }[] = logoUpload
      ? [{ key: "business.logo_path", value: logoUpload, is_public: true }]
      : fd.get("remove_logo") === "on"
        ? [{ key: "business.logo_path", value: "", is_public: true }]
        : [];
    const rows: { key: string; value: NonNullable<Json>; is_public: boolean }[] = [
      ...logoRows,
      { key: "legal.terms", value: str(fd.get("legal_terms"), 20000), is_public: true },
      { key: "legal.privacy", value: str(fd.get("legal_privacy"), 20000), is_public: true },
      { key: "business.profile", value: profile, is_public: true },
      { key: "business.contact", value: contact, is_public: true },
      { key: "business.hours", value: hours, is_public: true },
      { key: "business.service_area", value: nullable("service_area", 300) ?? "", is_public: true },
      { key: "features", value: features, is_public: true },
      { key: "booking.time_slots", value: slots, is_public: true },
      { key: "site.demo_mode", value: fd.get("demo_mode") === "on", is_public: true },
      { key: "pricing.disclaimer", value: str(fd.get("pricing_disclaimer"), 300) || "Prices are indicative. The final quotation is confirmed after inspection.", is_public: true },
    ];
    for (const r of rows) check(await supabase.from("business_settings").upsert({ ...r, updated_by: user.id }, { onConflict: "key" }));
    revalidatePath("/", "layout");
    return { ok: true, message: "Settings saved. The website updates immediately." };
  });
}

/**
 * Removes demo seed data in ONE database transaction (owner only). Real
 * prices and records the business has added are never deleted; demo
 * catalogue entries they've built on are kept and marked as real.
 */
export async function purgeDemoData(fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  if (fd.get("confirm") !== "DELETE DEMO DATA") return { ok: false, message: "Type DELETE DEMO DATA to confirm." };
  return runStaffAction("admin", async ({ supabase }) => {
    const { data } = check(await supabase.rpc("purge_demo_data"));
    const counts = data as Record<string, number>;
    revalidatePath("/", "layout");
    const summary = Object.entries(counts).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k.replace("_", " ")}`).join(", ");
    return { ok: true, message: summary ? `Demo data removed: ${summary}.` : "No demo data left to remove." };
  });
}
