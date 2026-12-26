import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/misc";
import { getBusinessSettings } from "@/lib/business/settings";
import { getBrands } from "@/lib/catalog/queries";
import { telLink } from "@/lib/business/settings";
import { formatOpeningHours } from "@/lib/format";
import { formatPhone } from "@/lib/validations/phone";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const { profile } = await getBusinessSettings();
  return { title: "About", description: `About ${profile.name}, smartphone repair in ${profile.city}.`, alternates: { canonical: "/about" } };
}

/**
 * Only verified facts belong here. Story, years in business, certifications,
 * awards and technician details are deliberately NOT written until the owner
 * supplies them (business.profile.description / founded_year in settings).
 */
export default async function AboutPage() {
  const [settings, brands] = await Promise.all([getBusinessSettings(), getBrands()]);
  const { profile } = settings;

  return (
    <>
      <PageHeader crumbs={[{ label: "About" }]} title={`About ${profile.name}`} intro={`A smartphone repair shop in ${profile.city}, ${profile.region}.`} />
      <div className="container-page grid gap-16 py-16 lg:grid-cols-[1.4fr_1fr]">
        <div className="prose-page space-y-6 text-lg leading-relaxed text-titanium-300">
          {profile.description ? (
            profile.description.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)
          ) : (
            <Notice title="The shop's story is on its way">
              This page will tell the shop&apos;s own story (how it started, the people behind the bench, and what they
              specialise in) once those details have been confirmed by the owner. We don&apos;t publish claims we can&apos;t
              verify.
            </Notice>
          )}

          <h2 className="type-wide pt-6 text-h3 font-semibold text-white">How we work</h2>
          <p>
            Every repair begins with an inspection. You receive a quotation before any paid work, choose the part grade where
            more than one is available, and can follow each stage of the repair online with your booking reference.
          </p>
          <p>
            We don&apos;t promise outcomes before examining a phone, and we always discuss data backup before work that could
            affect it. Warranty terms are written on your quotation and invoice and recorded against your repair.
          </p>
        </div>

        <aside className="h-fit space-y-8 rounded-xl border border-graphite-800 bg-graphite-950 p-8">
          <div>
            <p className="text-sm text-titanium-500">Phones we work on</p>
            <p className="mt-2 leading-relaxed text-titanium-200">{brands.data.map((b) => b.name).join(", ") || "Not yet configured"}</p>
          </div>
          {settings.contact.address && (
            <div>
              <p className="text-sm text-titanium-500">Visit</p>
              <address className="mt-2 not-italic leading-relaxed text-titanium-200">{settings.contact.address}</address>
              {settings.contact.mapsUrl && (
                <a href={settings.contact.mapsUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-sm text-electric-400 hover:underline">
                  Get directions
                </a>
              )}
            </div>
          )}
          {formatOpeningHours(settings.hours).length > 0 && (
            <div>
              <p className="text-sm text-titanium-500">Opening hours</p>
              {formatOpeningHours(settings.hours).map((h) => (
                <p key={h.days} className="mt-2 text-titanium-200">
                  {h.days}, <span className="tabular">{h.time}</span>
                </p>
              ))}
            </div>
          )}
          {settings.contact.phone && telLink(settings) && (
            <div>
              <p className="text-sm text-titanium-500">Phone</p>
              <a href={telLink(settings)!} className="tabular mt-2 inline-block text-titanium-200 hover:text-white">
                {formatPhone(settings.contact.phone)}
              </a>
            </div>
          )}
          {profile.foundedYear && (
            <div>
              <p className="text-sm text-titanium-500">Repairing phones since</p>
              <p className="tabular mt-2 text-2xl font-semibold text-white">{profile.foundedYear}</p>
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/booking">Book a repair</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/our-work">See our work</Link>
            </Button>
          </div>
        </aside>
      </div>
    </>
  );
}
