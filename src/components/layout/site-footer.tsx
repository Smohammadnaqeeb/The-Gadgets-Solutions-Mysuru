import Link from "next/link";
import { footerNav } from "@/config/site";
import { Wordmark } from "@/components/layout/wordmark";
import type { BusinessSettings } from "@/config/business";
import { formatPhone } from "@/lib/validations/phone";
import { telLink } from "@/lib/business/settings";
import { formatOpeningHours } from "@/lib/format";
import { publicMediaUrl } from "@/lib/catalog/queries";

export function SiteFooter({ settings }: { settings: BusinessSettings }) {
  const { profile, contact } = settings;
  const tel = telLink(settings);
  const hours = formatOpeningHours(settings.hours);
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-graphite-800 bg-black pb-28 pt-16 lg:pb-12">
      <div className="container-page grid gap-12 lg:grid-cols-[1.4fr_2fr]">
        <div>
          <Wordmark name={profile.name} logoUrl={publicMediaUrl(settings.logoPath)} />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-titanium-500">
            Smartphone repair in {profile.city}. Book online, get an indicative price, and track your repair
            from drop-off to pickup.
          </p>
          <dl className="mt-6 space-y-2 text-sm">
            <div className="flex gap-2">
              <dt className="w-16 shrink-0 text-titanium-500">Phone</dt>
              <dd className="text-titanium-300">
                {contact.phone && tel ? (
                  <a href={tel} className="tabular hover:text-white">
                    {formatPhone(contact.phone)}
                  </a>
                ) : (
                  "Not yet published"
                )}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-16 shrink-0 text-titanium-500">Address</dt>
              <dd className="text-titanium-300">
                {contact.address ? <address className="not-italic">{contact.address}</address> : "Not yet published"}
                {contact.mapsUrl && (
                  <a href={contact.mapsUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-electric-400 hover:underline">
                    Get directions
                  </a>
                )}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-16 shrink-0 text-titanium-500">Hours</dt>
              <dd className="text-titanium-300">
                {hours.length ? hours.map((h) => <span key={h.days} className="block">{h.days}, {h.time}</span>) : "Not yet published"}
              </dd>
            </div>
          </dl>
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {footerNav.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <p className="text-sm font-medium text-white">{group.title}</p>
              <ul className="mt-4 space-y-2.5">
                {group.items.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="text-sm text-titanium-400 transition-colors hover:text-white">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      <div className="container-page mt-14 flex flex-col gap-3 border-t border-graphite-800 pt-6 text-xs leading-relaxed text-titanium-500 sm:flex-row sm:justify-between">
        <p>
          © {year} {profile.name}. Independent repair service. Brand names are used only to identify compatible
          devices; we are not affiliated with or endorsed by any manufacturer.
        </p>
        <Link href="/admin" className="shrink-0 hover:text-titanium-300">
          Staff sign-in
        </Link>
      </div>
    </footer>
  );
}
