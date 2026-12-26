# System Architecture

```
Browser ──► Next.js 16 (App Router, Vercel)
              ├─ Static/ISR public pages (revalidate 300s) ── anon Supabase client (RLS)
              ├─ Dynamic pages (booking, account, admin) ──── user-session client (RLS)
              ├─ Server actions / route handlers ──────────── service-role client (server only)
              └─ proxy.ts: session refresh + optimistic auth redirect
                         │
                         ▼
            Supabase: Postgres (RLS, triggers, SECURITY DEFINER RPCs) · Auth · Storage
                         │
            External (optional): OpenAI · Razorpay · WhatsApp Cloud API · Resend
```

## Frontend
- **Next.js 16.5** with TypeScript and React 19. Next 16 renames Middleware to **Proxy** (`src/proxy.ts`).
- **Tailwind CSS 4.** Design tokens live in `src/app/globals.css`. One typeface, Archivo variable, uses its width axis: expanded for headlines (`.type-machined`), normal for body text.
- **UI primitives:** shadcn-style components on `radix-ui` (`src/components/ui`).
- **3D:**
  - Built with React Three Fiber and drei.
  - `src/components/3d/phone-model.tsx` is a procedural phone with explodable layers and selectable parts (`parts.ts` maps parts to the `device_component` enum).
  - The hero (`hero-scene.tsx`) is scroll-driven with GSAP ScrollTrigger, and pins on desktop only.
  - The explorer (`interactive-scene.tsx`) uses OrbitControls on desktop and buttons on touch screens, so page scrolling still works.
  - `use-render-capability.ts` checks for WebGL, reduced motion, Save-Data and low memory, and falls back to `phone-illustration.tsx` (SVG) or `damage-selector.tsx` (accessible 2D selector).
  - Canvases stop rendering when off-screen, and the 3D code is loaded with `next/dynamic` (`ssr: false`).
- **Motion:**
  - **Scroll reveals.** CSS transitions on `[data-reveal]` are driven by one shared IntersectionObserver (`components/motion/reveal-observer.tsx`). Content is visible without JavaScript, and a 2.5 s safety net applies until the observer runs.
  - **Parallax.** CSS scroll-driven animations (`.parallax-slow`, `.parallax-zoom`), with no JavaScript; unsupported browsers simply skip them.
  - **Hero.** GSAP ScrollTrigger drives the scroll timeline and pins on desktop. The entrance is CSS that starts at first paint.
  - **UI transitions.** Motion handles booking and finder step transitions, the navigation indicator and the explorer panel.
  - **Page transitions.** `app/template.tsx` fades opacity only, because a transform would break GSAP pinning.
  - **Cards.** `TiltLink` adds tilt and a spotlight for fine pointers only; touch devices get press feedback.
  - **Reduced motion** disables all of the above.
- **3D performance:** canvases pause off-screen, resolution adapts to frame rate (drei `PerformanceMonitor`), shadow resolution and pixel density are capped on mobile, there are no sparkles or labels on mobile, and part labels are plain DOM projected from 3D anchors (no extra React roots).

## Rendering strategy
`cacheComponents` / partial prefetching are **disabled** on purpose. Accounts, admin and tracking read the session cookie on every request, and the classic model keeps that simple:

| Kind | Pages | How they're served |
|---|---|---|
| Public | Home, services, devices, estimate, contact, etc. | Static, revalidated every 5 minutes; catalogue changes call `revalidatePath` |
| Dynamic | Booking, account, admin, APIs | Rendered per request |

## Backend
- **Data access:** `src/lib/catalog/queries.ts` handles public reads, and every call returns `{data, ok}` so pages can show honest "unavailable" states. `src/lib/auth/session.ts` resolves the user and role through `current_app_role()`.
- **Mutations:** each dashboard action calls `runStaffAction` (`src/lib/admin/action.ts`), which re-checks the role and uses the user-bound client, so RLS and column-protection triggers still apply.
- **Service role** is used only for:
  - guest bookings (`create_booking`), tracking (`track_repair`) and warranty verification
  - linking guest bookings, which requires proof
  - rate limiting, notification logs, Razorpay payment rows and webhooks, and demo purge
- **Uploads:** images are downscaled in the browser (`lib/client/image-compress.ts`), and the server-action body limit is 11 MB. Every file's signature is checked on the server.
- **Security headers:** production adds a Content-Security-Policy alongside HSTS, nosniff, frame and referrer policies (`next.config.ts`). Redirect targets go through `lib/security/redirect.ts`.
- **Rate limiting:** a fixed window in Postgres (`check_rate_limit`), keyed by a hashed IP, phone, reference or user. It works across serverless instances.

## Auth
- Supabase Auth with email and password, plus a password-reset email route (`/auth/confirm`).
- The `handle_new_user` trigger creates the profile. Guest history links automatically only for OTP-confirmed phone sign-ups; otherwise the customer links it with reference + phone.

## Integrations
| Integration | Files | Enabled when | Notes |
|---|---|---|---|
| AI assistant | `api/assistant`, `lib/ai/tools.ts` | Feature flag on + `OPENAI_API_KEY` | Tool-calling against public catalogue data only; prices come only from `get_price`; never reads customer records |
| Razorpay | `api/payments/order`, `api/payments/verify`, `api/webhooks/razorpay` | Feature flag on + key, secret and webhook secret | Amount computed on the server; HMAC verification; idempotent; no card data stored |
| WhatsApp | `lib/notifications` | Token, phone ID and templates set | Approved templates; sent only with customer consent; every attempt logged in `notification_logs` (sent, failed or skipped) |
| Email | `lib/notifications` | Resend key + from address | Admin alert and customer confirmation |

## Deployment
Vercel (Next.js) plus hosted Supabase. See `DEPLOYMENT.md`.
