import { describe, expect, it } from "vitest";
import { resolveSiteUrl } from "./site-url";

describe("resolveSiteUrl", () => {
  it("uses NEXT_PUBLIC_SITE_URL when set, without a trailing slash", () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://shop.example/", NODE_ENV: "production" })).toBe("https://shop.example");
  });

  // Regression: production on Vercel had no NEXT_PUBLIC_SITE_URL, so auth
  // emails redirected to http://localhost:3000 and could never complete.
  it("falls back to the Vercel production domain, never localhost, on a Vercel production deploy", () => {
    expect(
      resolveSiteUrl({
        NODE_ENV: "production",
        VERCEL_ENV: "production",
        VERCEL_PROJECT_PRODUCTION_URL: "the-gadgets-solutions-mysuru.vercel.app",
        VERCEL_URL: "the-gadgets-solutions-mysuru-abc123.vercel.app",
      }),
    ).toBe("https://the-gadgets-solutions-mysuru.vercel.app");
  });

  it("uses the deployment's own URL on a Vercel preview", () => {
    expect(
      resolveSiteUrl({ NODE_ENV: "production", VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "app-git-feature.vercel.app", VERCEL_URL: "app-xyz.vercel.app" }),
    ).toBe("https://app-git-feature.vercel.app");
  });

  it("defaults to localhost only in development and test", () => {
    expect(resolveSiteUrl({ NODE_ENV: "development" })).toBe("http://localhost:3000");
    expect(resolveSiteUrl({ NODE_ENV: "test" })).toBe("http://localhost:3000");
  });

  it("refuses to guess in a production build with no site URL at all", () => {
    expect(() => resolveSiteUrl({ NODE_ENV: "production" })).toThrow(/NEXT_PUBLIC_SITE_URL/);
  });

  it("rejects a malformed NEXT_PUBLIC_SITE_URL", () => {
    expect(() => resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "not a url", NODE_ENV: "production" })).toThrow(/NEXT_PUBLIC_SITE_URL/);
  });
});
