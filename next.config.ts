import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseHost = supabaseUrl ? new URL(supabaseUrl) : undefined;

/**
 * Content-Security-Policy (production only; the dev server needs eval for HMR).
 * Next.js's inline bootstrap scripts require 'unsafe-inline' without nonces;
 * the policy still blocks third-party script hosts, framing and plugins.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob:${supabaseHost ? ` ${supabaseHost.origin}` : ""}`,
  "font-src 'self' data:",
  `connect-src 'self'${supabaseHost ? ` ${supabaseHost.origin} wss://${supabaseHost.host}` : ""} https://api.razorpay.com https://lumberjack.razorpay.com`,
  "frame-src 'self' https://www.google.com https://api.razorpay.com https://checkout.razorpay.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const securityHeaders = [
  ...(process.env.NODE_ENV === "production" ? [{ key: "Content-Security-Policy", value: csp }] : []),
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self \"https://api.razorpay.com\" \"https://checkout.razorpay.com\")" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  // Cache Components / partial prefetching are intentionally NOT enabled:
  // most of this app (accounts, admin, tracking) reads the Supabase session
  // cookie per request, and the classic dynamic/ISR model keeps that simpler.
  // See docs/SYSTEM_ARCHITECTURE.md → "Rendering strategy".
  poweredByHeader: false,
  experimental: {
    // Default is 1 MB, which rejected ordinary phone photos. Images are also
    // downscaled in the browser before upload (see compressImagesInFormData),
    // keeping requests under hosting limits (Vercel: 4.5 MB).
    serverActions: { bodySizeLimit: "11mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: supabaseHost
      ? [
          {
            protocol: supabaseHost.protocol.replace(":", "") as "http" | "https",
            hostname: supabaseHost.hostname,
            port: supabaseHost.port,
            pathname: "/storage/v1/object/public/**",
          },
        ]
      : [],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
