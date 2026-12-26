import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";
import { getServices } from "@/lib/catalog/queries";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const services = await getServices();
  const now = new Date();
  const staticRoutes = ["", "/services", "/devices", "/estimate", "/booking", "/track", "/warranty", "/about", "/our-work", "/reviews", "/contact", "/privacy", "/terms"];
  return [
    ...staticRoutes.map((p) => ({ url: `${siteUrl}${p}`, lastModified: now, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 })),
    ...services.data.map((s) => ({ url: `${siteUrl}/services/${s.slug}`, lastModified: new Date(s.updated_at), changeFrequency: "monthly" as const, priority: 0.8 })),
  ];
}
