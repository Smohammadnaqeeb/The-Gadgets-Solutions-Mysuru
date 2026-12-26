import Link from "next/link";
import { MapPin, Phone, Mail, Clock, MessageCircle, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/misc";
import type { BusinessSettings } from "@/config/business";
import { telLink, whatsappLink } from "@/lib/business/settings";
import { formatOpeningHours } from "@/lib/format";
import { formatPhone } from "@/lib/validations/phone";

function Row({ icon: Icon, label, children }: { icon: typeof MapPin; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4 border-b border-graphite-800 py-5">
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-titanium-500" />
      <div>
        <dt className="text-sm text-titanium-500">{label}</dt>
        <dd className="mt-1 text-titanium-200">{children}</dd>
      </div>
    </div>
  );
}

const missing = <span className="text-titanium-500">Not yet published</span>;

/** Contact + location. Only configured details are shown; nothing is invented. */
export function VisitSection({ settings, headingLevel = "h2" }: { settings: BusinessSettings; headingLevel?: "h1" | "h2" }) {
  const { contact, hours, profile } = settings;
  const tel = telLink(settings);
  const wa = whatsappLink(settings, "Hi, I'd like to ask about a phone repair.");
  const openingHours = formatOpeningHours(hours);

  return (
    <section aria-labelledby="visit-title" className="border-t border-graphite-800 bg-graphite-950 py-24">
      <div className="container-page grid gap-12 lg:grid-cols-2">
        <div data-reveal>
          <SectionHeading as={headingLevel} id="visit-title" title={`Visit ${profile.name}`} intro={`Smartphone repair in ${profile.city}, ${profile.region}.`} />
          <dl className="mt-8">
            <Row icon={MapPin} label="Address">
              {contact.address ? <address className="not-italic">{contact.address}</address> : missing}
            </Row>
            <Row icon={Phone} label="Phone">
              {contact.phone && tel ? (
                <a href={tel} className="tabular hover:text-white">
                  {formatPhone(contact.phone)}
                </a>
              ) : (
                missing
              )}
            </Row>
            <Row icon={Mail} label="Email">
              {contact.email ? (
                <a href={`mailto:${contact.email}`} className="hover:text-white">
                  {contact.email}
                </a>
              ) : (
                missing
              )}
            </Row>
            <Row icon={Clock} label="Opening hours">
              {openingHours.length ? (
                <ul className="space-y-0.5">
                  {openingHours.map((h) => (
                    <li key={h.days}>
                      {h.days}, <span className="tabular">{h.time}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                missing
              )}
            </Row>
          </dl>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/booking">Book a repair</Link>
            </Button>
            {tel && (
              <Button asChild variant="outline">
                <a href={tel}>
                  <Phone /> Call the shop
                </a>
              </Button>
            )}
            {contact.mapsUrl && (
              <Button asChild variant="outline">
                <a href={contact.mapsUrl} target="_blank" rel="noopener noreferrer">
                  <Navigation /> Get directions
                </a>
              </Button>
            )}
            {wa ? (
              <Button asChild variant="ghost">
                <a href={wa} target="_blank" rel="noopener noreferrer">
                  <MessageCircle /> WhatsApp
                </a>
              </Button>
            ) : (
              <Button variant="ghost" disabled title="WhatsApp number not yet configured">
                <MessageCircle /> WhatsApp unavailable
              </Button>
            )}
          </div>
        </div>

        <div data-reveal="scale" className="relative min-h-80 overflow-hidden rounded-2xl border border-graphite-800 bg-graphite-900">
          {contact.mapsEmbedUrl ? (
            <iframe
              title={`Map showing ${profile.name}`}
              src={contact.mapsEmbedUrl}
              className="absolute inset-0 h-full w-full grayscale invert-[0.9] hue-rotate-180"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          ) : contact.address ? (
            // No embedded map (avoids loading Google's scripts on every visit): a directions card instead.
            <div className="absolute inset-0 flex flex-col justify-end bg-[radial-gradient(ellipse_at_30%_20%,rgb(47_125_255/0.16),transparent_60%)] p-8">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-30 [background-image:linear-gradient(var(--color-graphite-700)_1px,transparent_1px),linear-gradient(90deg,var(--color-graphite-700)_1px,transparent_1px)] [background-size:40px_40px] [mask-image:radial-gradient(ellipse_at_40%_40%,black,transparent_75%)]"
              />
              <span aria-hidden className="pulse-ring absolute left-[38%] top-[36%] flex size-12 items-center justify-center rounded-full bg-electric-500/20 ring-1 ring-electric-400/50">
                <MapPin className="size-5 text-electric-300" />
              </span>
              <div className="relative">
                <p className="font-medium text-white">{profile.name}</p>
                <address className="mt-1 max-w-sm text-sm not-italic leading-relaxed text-titanium-300">{contact.address}</address>
                {contact.mapsUrl && (
                  <Button asChild size="sm" className="mt-5">
                    <a href={contact.mapsUrl} target="_blank" rel="noopener noreferrer">
                      <Navigation /> Open in Google Maps
                    </a>
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center">
              <MapPin aria-hidden className="size-8 text-graphite-600" />
              <p className="mt-3 font-medium text-titanium-300">Map not yet configured</p>
              <p className="mt-1 max-w-xs text-sm text-titanium-500">The shop&apos;s exact location will appear here once it has been verified.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
