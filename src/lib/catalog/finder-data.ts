import "server-only";
import { getAvailability, getBrands, getCatalogPrices, getModels, getServices } from "./queries";
import type { CatalogPriceRow } from "@/lib/pricing/estimate";
import type { DeviceComponent } from "@/components/3d/parts";

/** Compact, serialisable catalogue snapshot for the client-side finder. */
export type FinderData = {
  ok: boolean;
  brands: { id: string; slug: string; name: string }[];
  models: { id: string; brandId: string; slug: string; name: string; releaseYear: number | null; imageUrl: string | null }[];
  services: { id: string; slug: string; name: string; component: DeviceComponent; requiresInspection: boolean; shortDescription: string; icon: string | null }[];
  availability: { modelId: string; serviceId: string; isAvailable: boolean; note: string | null }[];
  prices: CatalogPriceRow[];
};

export async function getFinderData(): Promise<FinderData> {
  const [brands, models, services, availability, prices] = await Promise.all([
    getBrands(),
    getModels(),
    getServices(),
    getAvailability(),
    getCatalogPrices(),
  ]);
  return {
    ok: brands.ok && models.ok && services.ok && availability.ok && prices.ok,
    brands: brands.data.map((b) => ({ id: b.id, slug: b.slug, name: b.name })),
    models: models.data.map((m) => ({
      id: m.id,
      brandId: m.brand_id,
      slug: m.slug,
      name: m.name,
      releaseYear: m.release_year,
      imageUrl: m.image_url,
    })),
    services: services.data.map((s) => ({
      id: s.id,
      slug: s.slug,
      name: s.name,
      component: s.component,
      requiresInspection: s.requires_inspection,
      shortDescription: s.short_description,
      icon: s.icon,
    })),
    availability: availability.data.map((a) => ({
      modelId: a.model_id,
      serviceId: a.service_id,
      isAvailable: a.is_available,
      note: a.availability_note,
    })),
    prices: prices.data.map((p) => ({
      price_id: p.price_id,
      model_id: p.model_id,
      service_id: p.service_id,
      option_id: p.option_id,
      option_name: p.option_name,
      part_grade: p.part_grade,
      price_paise: p.price_paise,
      price_max_paise: p.price_max_paise,
      duration_minutes: p.duration_minutes,
      warranty_days: p.warranty_days,
      in_stock: p.in_stock,
      is_available: p.is_available,
      is_demo: p.is_demo,
    })),
  };
}
