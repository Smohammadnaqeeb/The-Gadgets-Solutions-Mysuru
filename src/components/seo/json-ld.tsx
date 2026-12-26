import type { BusinessSettings } from "@/config/business";
import { siteUrl } from "@/lib/env";

/** Safely serialise JSON-LD (escapes "<" to prevent script injection). */
function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

const DAY: Record<string, string> = {
  mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday",
};

/**
 * LocalBusiness structured data. Only verified/configured fields are emitted;
 * nothing is invented (no rating, no address unless configured).
 */
export function LocalBusinessJsonLd({ settings }: { settings: BusinessSettings }) {
  const { profile, contact, hours } = settings;
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "ElectronicsRepair",
    "@id": `${siteUrl}/#business`,
    name: profile.name,
    url: siteUrl,
    areaServed: profile.city,
  };
  if (settings.logoPath) data.logo = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/public-media/${settings.logoPath}`;
  if (contact.phone) data.telephone = contact.phone;
  if (contact.email) data.email = contact.email;
  if (contact.address) {
    data.address = {
      "@type": "PostalAddress",
      streetAddress: contact.address,
      addressLocality: profile.city,
      addressRegion: profile.region,
      postalCode: profile.postalCode ?? undefined,
      addressCountry: profile.country,
    };
  }
  if (contact.latitude !== null && contact.longitude !== null) {
    data.geo = { "@type": "GeoCoordinates", latitude: contact.latitude, longitude: contact.longitude };
  }
  if (contact.mapsUrl) data.hasMap = contact.mapsUrl;
  if (contact.googleProfileUrl) data.sameAs = [contact.googleProfileUrl];
  if (hours?.length) {
    data.openingHoursSpecification = hours.map((h) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: DAY[h.day],
      opens: h.open,
      closes: h.close,
    }));
  }
  return <JsonLd data={data} />;
}

export function ServiceJsonLd({ name, description, slug, businessName }: { name: string; description: string; slug: string; businessName: string }) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "Service",
        name,
        description,
        serviceType: "Smartphone repair",
        url: `${siteUrl}/services/${slug}`,
        provider: { "@type": "ElectronicsRepair", "@id": `${siteUrl}/#business`, name: businessName },
      }}
    />
  );
}

export function FaqJsonLd({ items }: { items: { question: string; answer: string }[] }) {
  if (!items.length) return null;
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: items.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
      }}
    />
  );
}
