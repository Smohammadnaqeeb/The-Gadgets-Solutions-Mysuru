/**
 * CENTRAL BUSINESS CONFIGURATION — fallback values only.
 *
 * The source of truth is the `business_settings` table (editable from the
 * admin dashboard). These defaults are used only if the database is
 * unreachable or a key is missing. They are deliberately PLACEHOLDERS:
 * `null` means "not yet provided by the business" and the UI shows an
 * explicit "not yet configured" state instead of inventing a value.
 *
 * Business identity status: UNVERIFIED — see docs/BUSINESS_RESEARCH.md.
 */

export type OpeningHours = { day: "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun"; open: string; close: string }[];

export type BusinessProfile = {
  name: string;
  nameVerified: boolean;
  tagline: string;
  city: string;
  region: string;
  country: string;
  postalCode: string | null;
  foundedYear: number | null;
  description: string | null;
};

export type BusinessContact = {
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  mapsUrl: string | null;
  mapsEmbedUrl: string | null;
  googlePlaceId: string | null;
  googleProfileUrl: string | null;
  latitude: number | null;
  longitude: number | null;
};

export type FeatureFlags = {
  pickupEnabled: boolean;
  onlinePaymentsEnabled: boolean;
  whatsappEnabled: boolean;
  aiAssistantEnabled: boolean;
  customerAccountsEnabled: boolean;
};

export type TimeSlot = { id: string; label: string };

export type LegalText = {
  /** Terms of service approved by the business; null = not yet published. */
  terms: string | null;
  /** Privacy notice approved by the business; null = default factual notice. */
  privacy: string | null;
};

export type BusinessSettings = {
  profile: BusinessProfile;
  /** Uploaded logo (public-media path); null = text wordmark. */
  logoPath: string | null;
  legal: LegalText;
  contact: BusinessContact;
  hours: OpeningHours | null;
  serviceArea: string | null;
  features: FeatureFlags;
  timeSlots: TimeSlot[];
  maxAdvanceDays: number;
  demoMode: boolean;
  pricingDisclaimer: string;
  /** True when values came from the fallback because the DB was unreachable. */
  isFallback: boolean;
};

export const DEFAULT_BUSINESS_SETTINGS: BusinessSettings = {
  logoPath: null,
  legal: { terms: null, privacy: null },
  profile: {
    name: "The Gadgets Solutions",
    nameVerified: false,
    tagline: "Smartphone repair in Mysuru",
    city: "Mysuru",
    region: "Karnataka",
    country: "IN",
    postalCode: null,
    foundedYear: null,
    description: null,
  },
  contact: {
    phone: null,
    whatsapp: null,
    email: null,
    address: null,
    mapsUrl: null,
    mapsEmbedUrl: null,
    googlePlaceId: null,
    googleProfileUrl: null,
    latitude: null,
    longitude: null,
  },
  hours: null,
  serviceArea: null,
  features: {
    pickupEnabled: false,
    onlinePaymentsEnabled: false,
    whatsappEnabled: false,
    aiAssistantEnabled: false,
    customerAccountsEnabled: true,
  },
  timeSlots: [],
  maxAdvanceDays: 60,
  demoMode: true,
  pricingDisclaimer:
    "Prices are indicative. The final quotation is confirmed after a technician physically inspects your device.",
  isFallback: true,
};
