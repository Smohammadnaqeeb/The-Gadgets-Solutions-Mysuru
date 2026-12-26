import "server-only";
import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

type Tables = Database["public"]["Tables"];
export type Brand = Tables["phone_brands"]["Row"];
export type PhoneModel = Tables["phone_models"]["Row"];
export type RepairService = Tables["repair_services"]["Row"];
export type RepairOption = Tables["repair_options"]["Row"];
export type Faq = Tables["faqs"]["Row"];
export type Review = Tables["reviews"]["Row"];
export type GalleryImage = Tables["gallery_images"]["Row"];
export type CatalogPrice = Database["public"]["Views"]["catalog_prices"]["Row"];

/** Result wrapper so pages can show an honest "temporarily unavailable" state. */
export type Loaded<T> = { data: T; ok: boolean };

async function load<T>(label: string, fn: () => PromiseLike<{ data: T | null; error: unknown }>, fallback: T): Promise<Loaded<T>> {
  try {
    const { data, error } = await fn();
    if (error) throw error;
    return { data: data ?? fallback, ok: true };
  } catch (err) {
    console.error(`[catalog] ${label} failed:`, err instanceof Error ? err.message : err);
    return { data: fallback, ok: false };
  }
}

const db = () => createPublicClient();

export const getBrands = cache(() =>
  load("brands", () => db().from("phone_brands").select("*").order("sort_order").order("name"), [] as Brand[]),
);

export const getModels = cache(() =>
  load(
    "models",
    () => db().from("phone_models").select("*").order("sort_order").order("name"),
    [] as PhoneModel[],
  ),
);

export const getServices = cache(() =>
  load("services", () => db().from("repair_services").select("*").order("sort_order").order("name"), [] as RepairService[]),
);

export const getServiceBySlug = cache(async (slug: string) =>
  load(
    `service:${slug}`,
    () => db().from("repair_services").select("*").eq("slug", slug).maybeSingle(),
    null as RepairService | null,
  ),
);

export const getRepairOptions = cache(() =>
  load("options", () => db().from("repair_options").select("*").order("sort_order"), [] as RepairOption[]),
);

/** model ↔ service availability rows (small table; loaded whole and filtered). */
export const getAvailability = cache(() =>
  load(
    "availability",
    () => db().from("model_repair_services").select("model_id, service_id, is_available, availability_note"),
    [] as { model_id: string; service_id: string; is_available: boolean; availability_note: string | null }[],
  ),
);

export const getCatalogPrices = cache(() =>
  load("prices", () => db().from("catalog_prices").select("*"), [] as CatalogPrice[]),
);

export const getFaqs = cache(() =>
  load("faqs", () => db().from("faqs").select("*").order("sort_order"), [] as Faq[]),
);

export const getPublishedReviews = cache(() =>
  load(
    "reviews",
    () => db().from("reviews").select("*").eq("is_published", true).order("review_date", { ascending: false }),
    [] as Review[],
  ),
);

export const getPublishedGallery = cache(() =>
  load(
    "gallery",
    () => db().from("gallery_images").select("*").eq("is_published", true).order("sort_order"),
    [] as GalleryImage[],
  ),
);

/** Lowest configured price per service id ("from ₹X"). Demo flag carried. */
export const getServicePriceSummary = cache(async () => {
  const prices = await getCatalogPrices();
  const map = new Map<string, { min: number; isDemo: boolean }>();
  for (const p of prices.data) {
    if (!p.service_id || typeof p.price_paise !== "number" || p.is_available === false) continue;
    const cur = map.get(p.service_id);
    if (!cur || p.price_paise < cur.min) map.set(p.service_id, { min: p.price_paise, isDemo: Boolean(p.is_demo) });
  }
  return { data: map, ok: prices.ok };
});

/** Public URL for an object in the public-media bucket. */
export function publicMediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/public-media/${path.replace(/^\//, "")}`;
}
