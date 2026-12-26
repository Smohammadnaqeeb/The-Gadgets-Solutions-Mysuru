# The Gadgets Solutions: smartphone repair platform

A premium 3D website plus a full repair-shop management system: online booking, price estimates, repair tracking, customer accounts, and a workshop dashboard (repairs, quotations, invoices, inventory, warranties, reports).

> **Status:** business details are **placeholders awaiting verification**, and all catalogue, price and booking data is **labelled demo data**. See `docs/BUSINESS_RESEARCH.md`. Nothing is deployed.

**Stack:**
- Next.js 16, React 19, TypeScript and Tailwind 4
- React Three Fiber, GSAP and Motion for the 3D and animation
- Supabase: Postgres with RLS, Auth and Storage
- Vitest, pgTAP and Playwright for testing

## Requirements
- Node.js 22+
- Docker (for the local Supabase stack)

## Local setup
```bash
npm install
npm run db:start          # local Supabase (lean profile) in Docker
npm run env:local         # writes .env.local from the running stack (re-run after every db:start)
npm run db:reset          # apply all migrations + demo seed
npm run dev               # http://localhost:3000
```

> The local Supabase CLI can **regenerate its API keys** when containers are recreated. If bookings, tracking or the contact form suddenly fail with "temporarily unavailable", run `npm run env:local` and restart `npm run dev`.

### Create the owner account
1. Open http://localhost:3000/register and sign up. Locally, email confirmation is off; in production the owner must confirm their email first.
2. Grant the owner role:
   ```bash
   npm run admin:grant -- --email you@example.com --role owner
   ```
3. Sign in and open **/admin**. Owners can add administrators and technicians from **Team**; the people being added must already have confirmed accounts.

### Configure the business (Admin → Settings)
Name and logo, address, phone and WhatsApp, opening hours, map, booking time slots, pickup and delivery, terms of service, privacy notice, price disclaimer and feature switches. Brands, models, repair services, prices per model and part grade, and warranty periods and terms are managed under **Phones** and **Services & prices**. Anything left empty is shown as "not yet published".

### Remove demo data
Admin → Settings → *Remove demo data* (owner only, type `DELETE DEMO DATA`). It runs as a single database transaction. Anything you've added yourself (prices, models, bookings) is kept, and demo entries you've built on become regular entries.

## Scripts
| Script | Does |
|---|---|
| `dev` / `build` / `start` | Next.js |
| `typecheck`, `lint` | TypeScript and ESLint |
| `test` | Unit and component tests (Vitest) |
| `test:db` | Database and RLS tests (pgTAP) |
| `test:e2e` | Browser tests, desktop + Pixel 7 (Playwright, needs local Supabase + dev server) |
| `db:start` / `db:stop` / `db:reset` / `db:types` | Local Supabase |
| `env:local` | Regenerate `.env.local` from the running local stack |
| `admin:grant` | Grant `owner` / `admin` / `technician`, or `revoke` |

## Environment variables
See `.env.example`. Only `NEXT_PUBLIC_*` values reach the browser. `SUPABASE_SECRET_KEY` and every integration key are server-only. Paid integrations (OpenAI, Razorpay, WhatsApp, Resend, Google Places) stay disabled until their keys are set **and** the matching switch is enabled in Settings.

## Docs
- [Business research](docs/BUSINESS_RESEARCH.md)
- [Requirements](docs/PROJECT_REQUIREMENTS.md)
- [Architecture](docs/SYSTEM_ARCHITECTURE.md)
- [Database](docs/DATABASE_SCHEMA.md)
- [API](docs/API_DOCUMENTATION.md)
- [Deployment, backups and integrations](docs/DEPLOYMENT.md)
# The-Gadgets-Solutions-Mysuru
