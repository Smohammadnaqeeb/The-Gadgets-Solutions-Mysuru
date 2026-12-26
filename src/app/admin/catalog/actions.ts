"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { check, runStaffAction, type ActionResult } from "@/lib/admin/action";
import { detectImageType } from "@/lib/security/file-validation";
import type { Database } from "@/types/database";

type Component = Database["public"]["Enums"]["device_component"];
type Grade = Database["public"]["Enums"]["part_grade"];

const COMPONENTS: [Component, ...Component[]] = ["screen", "battery", "camera", "charging_port", "speaker", "back_panel", "microphone", "earpiece", "buttons", "motherboard", "network", "sensors", "software", "water_damage", "data", "other"];
const GRADES: [Grade, ...Grade[]] = ["original", "oem", "premium", "compatible", "refurbished", "not_applicable"];

const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes");
const lines = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 20);
const optInt = (v: FormDataEntryValue | null) => (v === null || v === "" ? null : Number(v));
const paise = (v: FormDataEntryValue | null) => (v === null || v === "" ? null : Math.round(Number(v) * 100));

/** Public pages are ISR-cached; refresh them after catalogue changes. */
function refreshPublic() {
  for (const p of ["/", "/services", "/devices", "/estimate", "/booking"]) revalidatePath(p);
  revalidatePath("/services/[slug]", "page");
  revalidatePath("/admin/catalog");
  revalidatePath("/admin/services");
}

// --------------------------------------------------------------------------- brands
export async function saveBrand(fd: FormData): Promise<ActionResult> {
  const id = fd.get("id") ? String(fd.get("id")) : null;
  const name = String(fd.get("name") ?? "").trim();
  const parsed = z
    .object({ name: z.string().min(1).max(60), slug, sort_order: z.number().int().min(0).max(999) })
    .safeParse({ name, slug: String(fd.get("slug") || slugify(name)), sort_order: Number(fd.get("sort_order") || 0) });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  return runStaffAction("admin", async ({ supabase }) => {
    if (id) check(await supabase.from("phone_brands").update({ ...parsed.data, is_demo: false }).eq("id", id));
    else check(await supabase.from("phone_brands").insert({ ...parsed.data, is_demo: false }));
    refreshPublic();
    return { ok: true, message: id ? "Brand saved." : "Brand added." };
  });
}

export async function toggleBrand(id: string, active: boolean): Promise<ActionResult> {
  return runStaffAction("admin", async ({ supabase }) => {
    check(await supabase.from("phone_brands").update({ is_active: active }).eq("id", id));
    refreshPublic();
    return { ok: true, message: active ? "Brand enabled." : "Brand hidden from the website." };
  });
}

// --------------------------------------------------------------------------- models
export async function saveModel(fd: FormData): Promise<ActionResult> {
  const id = fd.get("id") ? String(fd.get("id")) : null;
  const name = String(fd.get("name") ?? "").trim();
  const parsed = z
    .object({
      brand_id: z.uuid(),
      name: z.string().min(1).max(80),
      slug,
      series: z.string().max(40).nullable(),
      release_year: z.number().int().min(2007).max(2100).nullable(),
    })
    .safeParse({
      brand_id: fd.get("brand_id"),
      name,
      slug: String(fd.get("slug") || slugify(name)),
      series: String(fd.get("series") ?? "").trim() || null,
      release_year: optInt(fd.get("release_year")),
    });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const file = fd.get("image");
  return runStaffAction("admin", async ({ supabase }) => {
    let image_url: string | undefined;
    if (file instanceof File && file.size > 0) {
      if (file.size > 5 * 1024 * 1024) return { ok: false, message: "Images must be under 5 MB." };
      const bytes = new Uint8Array(await file.arrayBuffer());
      const t = detectImageType(bytes);
      if (!t || !["image/jpeg", "image/png", "image/webp", "image/avif"].includes(t.mime)) return { ok: false, message: "Use a JPEG, PNG, WebP or AVIF image." };
      const path = `models/${parsed.data.slug}-${Date.now()}.${t.ext}`;
      check(await supabase.storage.from("public-media").upload(path, bytes, { contentType: t.mime }));
      image_url = path;
    }
    const row = { ...parsed.data, ...(image_url ? { image_url } : {}), is_demo: false };
    if (id) check(await supabase.from("phone_models").update(row).eq("id", id));
    // New models start with no services; they're configured under Services & prices.
    else check(await supabase.from("phone_models").insert(row));
    refreshPublic();
    return { ok: true, message: id ? "Model saved." : "Model added. Configure its repairs and prices under Services & prices." };
  });
}

export async function toggleModel(id: string, active: boolean): Promise<ActionResult> {
  return runStaffAction("admin", async ({ supabase }) => {
    check(await supabase.from("phone_models").update({ is_active: active }).eq("id", id));
    refreshPublic();
    return { ok: true, message: active ? "Model enabled." : "Model marked discontinued (hidden from the website)." };
  });
}

// --------------------------------------------------------------------------- services
export async function saveService(fd: FormData): Promise<ActionResult> {
  const id = fd.get("id") ? String(fd.get("id")) : null;
  const name = String(fd.get("name") ?? "").trim();
  const parsed = z
    .object({
      name: z.string().min(2).max(80),
      slug,
      component: z.enum(COMPONENTS),
      short_description: z.string().max(200),
      description: z.string().max(3000),
      default_duration_minutes: z.number().int().positive().max(100_000).nullable(),
      default_warranty_days: z.number().int().min(0).max(3650).nullable(),
      warranty_terms: z.string().max(2000).nullable(),
      sort_order: z.number().int().min(0).max(999),
    })
    .safeParse({
      name,
      slug: String(fd.get("slug") || slugify(name)),
      component: fd.get("component"),
      short_description: String(fd.get("short_description") ?? "").trim(),
      description: String(fd.get("description") ?? "").trim(),
      default_duration_minutes: optInt(fd.get("default_duration_minutes")),
      default_warranty_days: optInt(fd.get("default_warranty_days")),
      warranty_terms: String(fd.get("warranty_terms") ?? "").trim() || null,
      sort_order: Number(fd.get("sort_order") || 0),
    });
  if (!parsed.success) return { ok: false, message: `${parsed.error.issues[0].path.join(".")}: ${parsed.error.issues[0].message}` };
  const row = {
    ...parsed.data,
    symptoms: lines(fd.get("symptoms")),
    procedure_steps: lines(fd.get("procedure_steps")),
    requires_inspection: fd.get("requires_inspection") === "on",
    is_active: fd.get("is_active") === "on",
    is_demo: false,
  };
  return runStaffAction("admin", async ({ supabase }) => {
    if (id) check(await supabase.from("repair_services").update(row).eq("id", id));
    else check(await supabase.from("repair_services").insert(row));
    refreshPublic();
    return { ok: true, message: "Service saved." };
  });
}

export async function saveOption(serviceId: string, fd: FormData): Promise<ActionResult> {
  const name = String(fd.get("name") ?? "").trim();
  const parsed = z
    .object({ name: z.string().min(2).max(80), slug, part_grade: z.enum(GRADES), description: z.string().max(300).nullable() })
    .safeParse({ name, slug: slugify(name), part_grade: fd.get("part_grade"), description: String(fd.get("description") ?? "").trim() || null });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  return runStaffAction("admin", async ({ supabase }) => {
    check(await supabase.from("repair_options").insert({ ...parsed.data, service_id: serviceId, is_demo: false }));
    refreshPublic();
    return { ok: true, message: "Part option added." };
  });
}

export async function toggleOption(id: string, active: boolean): Promise<ActionResult> {
  return runStaffAction("admin", async ({ supabase }) => {
    check(await supabase.from("repair_options").update({ is_active: active }).eq("id", id));
    refreshPublic();
    return { ok: true, message: active ? "Option enabled." : "Option disabled." };
  });
}

/**
 * Save one row of the price matrix: availability for (model, service) and a
 * price per option. An empty price removes that price (→ "Contact us").
 */
export async function savePriceRow(serviceId: string, modelId: string, fd: FormData): Promise<ActionResult> {
  const available = fd.get("available") === "on";
  const duration = optInt(fd.get("duration"));
  const warranty = optInt(fd.get("warranty"));
  if ((duration !== null && (!Number.isInteger(duration) || duration <= 0)) || (warranty !== null && (!Number.isInteger(warranty) || warranty < 0))) {
    return { ok: false, message: "Duration and warranty must be whole numbers." };
  }
  const entries = [...fd.entries()].filter(([k]) => k.startsWith("price:")).map(([k, v]) => [k.slice(6), paise(v)] as const);
  for (const [, p] of entries) if (p !== null && (!Number.isFinite(p) || p < 0)) return { ok: false, message: "Prices must be positive numbers." };

  return runStaffAction("admin", async ({ supabase }) => {
    const { data: mrs } = check(
      await supabase
        .from("model_repair_services")
        .upsert({ model_id: modelId, service_id: serviceId, is_available: available, is_demo: false }, { onConflict: "model_id,service_id" })
        .select("id")
        .single(),
    );
    for (const [optionKey, price] of entries) {
      const optionId = optionKey === "base" ? null : optionKey;
      const existing = await supabase
        .from("service_prices")
        .select("id")
        .eq("model_repair_service_id", mrs.id)
        .filter("repair_option_id", optionId ? "eq" : "is", optionId ?? null)
        .maybeSingle();
      if (price === null) {
        if (existing.data) check(await supabase.from("service_prices").delete().eq("id", existing.data.id));
      } else if (existing.data) {
        check(await supabase.from("service_prices").update({ price_paise: price, duration_minutes: duration, warranty_days: warranty, is_demo: false, is_active: true }).eq("id", existing.data.id));
      } else {
        check(await supabase.from("service_prices").insert({ model_repair_service_id: mrs.id, repair_option_id: optionId, price_paise: price, duration_minutes: duration, warranty_days: warranty, is_demo: false }));
      }
    }
    refreshPublic();
    revalidatePath(`/admin/services/${serviceId}`);
    return { ok: true, message: "Saved." };
  });
}
