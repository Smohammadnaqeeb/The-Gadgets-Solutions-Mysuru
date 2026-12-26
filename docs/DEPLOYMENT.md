# Deployment Guide

> Nothing has been deployed. Deployment, domain purchase and paid services need the owner's approval.

## 1. Local development
```bash
npm install
npm run db:start          # local Supabase in Docker (lean profile)
npm run env:local         # writes .env.local from `supabase status` (re-run after each db:start:
                          # the local CLI can regenerate keys when containers are recreated)
npm run db:reset          # apply migrations + demo seed
npm run dev               # http://localhost:3000
```
Local email (password reset) is caught by Mailpit at http://127.0.0.1:54324.

Create your first owner. They sign up on the site (and confirm their email in production) first, then run:
```bash
npm run admin:grant -- --email you@example.com --role owner
```
Further staff are added in Admin → Team. Only confirmed sign-in emails can be granted roles.

> `npm run admin:grant` reads `.env.local`, so it only ever targets the **local** database. For the first owner in **production**, use `scripts/production/bootstrap-owner.sql` in the production project's Supabase Dashboard → SQL Editor (no service-role key leaves Supabase). After that, add staff from Admin → Team.

## 2. Tests
```bash
npm run typecheck && npm run lint
npm test                  # unit tests (Vitest)
npm run test:db           # database/RLS tests (pgTAP)
npm run test:e2e          # end-to-end (Playwright, needs local Supabase + dev server)
npm run build             # production build
```

## 3. Supabase (production)
1. Create a project in the **Mumbai (ap-south-1)** region. This is a paid decision for the owner: the free tier pauses when inactive.
2. `npx supabase link --project-ref <ref>`, then `npx supabase db push` to apply the migrations.
3. **Do not run `seed.sql` in production** unless you want demo data. If you do, remove it later from Admin → Settings → Remove demo data (owner only, one transaction, keeps anything you've added).
4. Auth settings:
   - Site URL: `https://<domain>`
   - Redirect URLs: `https://<domain>/auth/confirm`
   - Enable email confirmations
   - Configure custom SMTP for reliable email
   - Edit the "Reset password" and "Confirm signup" templates to link to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery` (or `type=signup`) `&next=/reset-password` (or `/account`).
5. Optional: enable phone auth with an SMS provider for verified-phone sign-ups.

## 4. Vercel
1. Import the repository. The framework is Next.js.
2. Set environment variables from `.env.example`:
   - `NEXT_PUBLIC_SITE_URL`
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY`, marked **Sensitive** and server-only
   - optional integration keys
3. Deploy a **preview** first and run the smoke checks: home, booking, tracking, sign-in, admin.
   - Production builds send a Content-Security-Policy (see `next.config.ts`). If you add a new third-party service (analytics, chat), add its domain there.
   - Uploads: images are downscaled in the browser before upload and server actions accept up to 11 MB, but **Vercel limits request bodies to 4.5 MB**. Original HEIC photos larger than that (which browsers can't downscale) must be converted first.
4. Add the custom domain (DNS: A/ALIAS or CNAME as Vercel instructs). HTTPS is automatic.

## 5. Integrations (each optional)
| Integration | Steps | Cost |
|---|---|---|
| Razorpay | KYC; test keys first; add webhook `https://<domain>/api/webhooks/razorpay` for events `payment.captured`, `payment.failed`, `payment.authorized`; set the three env vars; enable *online payments* in Settings | Per-transaction fees |
| WhatsApp Business Cloud API | Meta Business verification; register a number; get templates approved (booking confirmation: 4 params name/reference/device/time; status update: 3 params name/reference/status); set env vars; enable WhatsApp consent in Settings | Per-conversation fees |
| OpenAI | Create a key with a usage limit; set `OPENAI_API_KEY`; enable the assistant in Settings | Paid per token |
| Resend | Verify the domain; set `RESEND_API_KEY`, `NOTIFY_FROM_EMAIL` and `ADMIN_NOTIFY_EMAIL` | Free tier available |

Test each integration in its sandbox or test mode before going live. The Settings page shows "Credentials set", but that doesn't mean the integration has been tested.

## 6. Go-live checklist
- [ ] Real business details entered and "verified" ticked (Admin → Settings), and logo uploaded
- [ ] Terms of service and privacy notice written or approved by the business (Admin → Settings)
- [ ] Real prices entered; demo data removed; demo notice switched off
- [ ] Opening hours and time slots set
- [ ] Privacy notice reviewed by the business
- [ ] Owner account created; staff accounts granted
- [ ] Supabase backups confirmed (see below)

## 7. Backups and recovery
- **Supabase Pro** includes daily backups. Point-in-time recovery is an add-on.
- Also schedule a logical dump, for example weekly with `pg_dump` via `supabase db dump`, to separate storage.
- Back up the `public-media` and `repair-photos` storage buckets, for example with `supabase storage` cp or the S3-compatible API.
- To restore: create a new project, `db push` the migrations, restore the dump, re-upload storage, and update the env vars.
