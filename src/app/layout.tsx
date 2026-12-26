import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
import { siteUrl } from "@/lib/env";
import { getBusinessSettings, telLink, whatsappLink } from "@/lib/business/settings";
import { formatPhone } from "@/lib/validations/phone";
import { getServices, publicMediaUrl } from "@/lib/catalog/queries";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { DemoNotice } from "@/components/layout/demo-notice";
import { MobileCtaBar } from "@/components/layout/mobile-cta-bar";
import { LocalBusinessJsonLd } from "@/components/seo/json-ld";
import { AssistantWidget } from "@/components/assistant/assistant-widget";
import { RevealObserver } from "@/components/motion/reveal-observer";
import { integrationStatus } from "@/lib/env.server";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const { profile } = await getBusinessSettings();
  const title = `${profile.name} | Smartphone repair in ${profile.city}`;
  const description = `Book smartphone repairs in ${profile.city}: screens, batteries, charging ports, cameras and more for iPhone, Samsung, OnePlus, Vivo, Oppo, Xiaomi, Redmi, Realme and Google Pixel. Indicative online prices and live repair tracking.`;
  return {
    metadataBase: new URL(siteUrl),
    title: { default: title, template: `%s | ${profile.name}` },
    description,
    applicationName: profile.name,
    alternates: { canonical: "/" },
    openGraph: { type: "website", siteName: profile.name, title, description, locale: "en_IN", url: "/" },
    twitter: { card: "summary_large_image", title, description },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [settings, services] = await Promise.all([getBusinessSettings(), getServices()]);
  const repairs = services.data.map((s) => ({ slug: s.slug, name: s.name, icon: s.icon, short: s.short_description }));
  const tel = telLink(settings);
  return (
    // suppressHydrationWarning: the inline script below adds the "js" class
    // to <html> before hydration (enables scroll reveals only when JS runs).
    <html lang="en-IN" className={`${archivo.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <RevealObserver />
        {settings.demoMode && <DemoNotice nameVerified={settings.profile.nameVerified} />}
        <SiteHeader
          businessName={settings.profile.name}
          logoUrl={publicMediaUrl(settings.logoPath)}
          repairs={repairs}
          phone={settings.contact.phone && tel ? { display: formatPhone(settings.contact.phone), href: tel } : null}
        />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter settings={settings} />
        <MobileCtaBar whatsappHref={whatsappLink(settings, "Hi, I need help with a phone repair.")} telHref={tel} />
        <Toaster theme="dark" position="top-center" richColors closeButton />
        {/* Shown only when enabled in settings AND an API key is configured. */}
        {settings.features.aiAssistantEnabled && integrationStatus().ai && <AssistantWidget />}
        <LocalBusinessJsonLd settings={settings} />
      </body>
    </html>
  );
}
