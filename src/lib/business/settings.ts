import "server-only";
import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/server";
import {
  DEFAULT_BUSINESS_SETTINGS as D,
  type BusinessSettings,
  type OpeningHours,
  type TimeSlot,
} from "@/config/business";
import type { Json } from "@/types/database";

type Obj = Record<string, Json | undefined>;
const obj = (v: Json | undefined): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const str = (v: Json | undefined): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: Json | undefined): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const bool = (v: Json | undefined, d: boolean): boolean => (typeof v === "boolean" ? v : d);

/** Pure mapper from raw settings rows to typed settings (unit-tested). */
export function mapSettings(rows: { key: string; value: Json }[]): BusinessSettings {
  const byKey = new Map(rows.map((r) => [r.key, r.value]));
  const p = obj(byKey.get("business.profile"));
  const c = obj(byKey.get("business.contact"));
  const f = obj(byKey.get("features"));
  const hours = byKey.get("business.hours");
  const slots = byKey.get("booking.time_slots");

  return {
    logoPath: str(byKey.get("business.logo_path")),
    legal: { terms: str(byKey.get("legal.terms")), privacy: str(byKey.get("legal.privacy")) },
    profile: {
      name: str(p.name) ?? D.profile.name,
      nameVerified: bool(p.name_verified, false),
      tagline: str(p.tagline) ?? D.profile.tagline,
      city: str(p.city) ?? D.profile.city,
      region: str(p.region) ?? D.profile.region,
      country: str(p.country) ?? D.profile.country,
      postalCode: str(p.postal_code),
      foundedYear: num(p.founded_year),
      description: str(p.description),
    },
    contact: {
      phone: str(c.phone),
      whatsapp: str(c.whatsapp),
      email: str(c.email),
      address: str(c.address),
      mapsUrl: str(c.maps_url),
      mapsEmbedUrl: str(c.maps_embed_url),
      googlePlaceId: str(c.google_place_id),
      googleProfileUrl: str(c.google_profile_url),
      latitude: num(c.latitude),
      longitude: num(c.longitude),
    },
    hours: Array.isArray(hours) && hours.length ? (hours as unknown as OpeningHours) : null,
    serviceArea: str(byKey.get("business.service_area")),
    features: {
      pickupEnabled: bool(f.pickup_enabled, false),
      onlinePaymentsEnabled: bool(f.online_payments_enabled, false),
      whatsappEnabled: bool(f.whatsapp_enabled, false),
      aiAssistantEnabled: bool(f.ai_assistant_enabled, false),
      customerAccountsEnabled: bool(f.customer_accounts_enabled, true),
    },
    timeSlots: Array.isArray(slots)
      ? (slots as unknown as TimeSlot[]).filter((s) => s && typeof s.id === "string" && typeof s.label === "string")
      : [],
    maxAdvanceDays: num(byKey.get("booking.max_advance_days")) ?? D.maxAdvanceDays,
    demoMode: bool(byKey.get("site.demo_mode"), true),
    pricingDisclaimer: str(byKey.get("pricing.disclaimer")) ?? D.pricingDisclaimer,
    isFallback: false,
  };
}

/** Public business settings (RLS returns only is_public rows). */
export const getBusinessSettings = cache(async (): Promise<BusinessSettings> => {
  try {
    const { data, error } = await createPublicClient().from("business_settings").select("key, value");
    if (error || !data) throw error ?? new Error("no data");
    return mapSettings(data);
  } catch (err) {
    console.error("[settings] falling back to defaults:", err instanceof Error ? err.message : err);
    return D;
  }
});

/** wa.me link if a WhatsApp number is configured, else null. */
export function whatsappLink(settings: BusinessSettings, text?: string): string | null {
  const n = settings.contact.whatsapp?.replace(/\D/g, "");
  if (!n) return null;
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function telLink(settings: BusinessSettings): string | null {
  const n = settings.contact.phone?.replace(/[^\d+]/g, "");
  return n ? `tel:${n}` : null;
}
