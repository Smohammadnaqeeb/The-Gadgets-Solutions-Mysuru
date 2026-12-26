type SiteEnv = Partial<
  Record<
    | "NEXT_PUBLIC_SITE_URL"
    | "NODE_ENV"
    | "VERCEL_ENV"
    | "VERCEL_PROJECT_PRODUCTION_URL"
    | "VERCEL_BRANCH_URL"
    | "VERCEL_URL",
    string | undefined
  >
>;

const DEV_URL = "http://localhost:3000";

/**
 * The public base URL used for canonical URLs, the sitemap and, critically,
 * the redirect target of auth emails (sign-up confirmation, password reset).
 *
 * Order: explicit NEXT_PUBLIC_SITE_URL → the Vercel deployment's own domain →
 * localhost in development/test only. A production build with none of these
 * throws instead of silently pointing auth emails at localhost.
 */
export function resolveSiteUrl(env: SiteEnv): string {
  const explicit = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) {
    let parsed: URL;
    try {
      parsed = new URL(explicit);
    } catch {
      throw new Error(`NEXT_PUBLIC_SITE_URL is not a valid URL: "${explicit}"`);
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  }

  const vercelHost =
    env.VERCEL_ENV === "production"
      ? env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL
      : env.VERCEL_ENV
        ? env.VERCEL_BRANCH_URL || env.VERCEL_URL
        : undefined;
  if (vercelHost) return `https://${vercelHost.replace(/\/+$/, "")}`;

  if (env.NODE_ENV !== "production") return DEV_URL;

  throw new Error(
    "NEXT_PUBLIC_SITE_URL is not set. Set it to the site's public https:// URL; auth emails redirect there.",
  );
}
