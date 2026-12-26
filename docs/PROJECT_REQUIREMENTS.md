# Project Requirements

## Purpose
A premium, mobile-first website and business platform for a smartphone repair shop in Mysuru. It should attract customers, take bookings, build trust, and run the workshop (repairs, quotations, invoices, inventory, warranties).

Business identity is **unverified** (see `BUSINESS_RESEARCH.md`). Every business-specific value is a placeholder held in the `business_settings` table, editable at **/admin/settings**.

## Roles
| Role | How assigned | Can |
|---|---|---|
| Visitor (anonymous) | n/a | Browse services, estimate prices, book as guest, track with reference + phone, verify warranties, send enquiries |
| Customer | Signs up (email + password) | All of the above, plus see their own bookings, repairs, quotations (approve/decline), invoices (PDF, pay online when enabled), warranties; link earlier guest bookings with reference + phone |
| Technician | Granted by an admin | See and update **assigned** repairs only: progress, notes, diagnosis, parts, photos, draft and send quotations |
| Administrator | Granted by an owner | Everything: bookings, repairs, catalogue, prices, inventory, customers, content, reports, settings |
| Owner | First admin, via `npm run admin:grant` | Administrator, plus can add or remove administrators and purge demo data |

Roles live in the `administrators` and `technicians` tables. They are never taken from the browser or from JWT metadata.

## Key user journeys
1. **Find and price.** Home → explorer or *Find your phone* → brand → model → problem → part option → indicative price → *Book this repair*.
2. **Book (guest).** Five steps: phone, problem, date and time, details, review. You get a reference such as `TGS-2612-7KQ4MZ`. Booking is idempotent and duplicates are blocked.
3. **Track.** Reference + mobile number → a 10-stage timeline, customer-visible notes, diagnosis summary, quotation, payment status and warranty.
4. **Workshop.**
   1. Admin confirms the booking, then creates a repair job (same reference) and assigns a technician.
   2. The technician runs diagnosis, records parts (stock is deducted) and drafts a quotation, then sends it.
   3. The customer approves online, or staff record the approval.
   4. Admin issues an invoice and takes payment.
   5. The job moves to ready for pickup, and a warranty is issued.
5. **Catalogue.** Admin adds brands and models, enables services per model, and sets a price per part grade. Public pages update immediately.

## Functional scope (implemented)
- **Public pages:** Home, Repairs, a page for each repair, Find your phone, Price estimate, Book, Booking confirmed, Track, Warranty check, About, Our work, Reviews, Contact, Privacy, Terms, 404, sitemap, robots.
- **3D:**
  - The hero phone is built in code and opens up on scroll.
  - An interactive phone section offers rotate, zoom, front/back views and an open-up mode, plus selectable parts that are linked to repair services.
  - An SVG fallback is used when WebGL is unavailable or Save-Data is on.
- **Accounts:** register, sign in, sign out, forgot and reset password, profile, guest-booking linking, online quotation approval.
- **Admin:**
  - overview stats
  - bookings (filters, confirm, cancel, no-show, check-in)
  - repairs (status, technician, intake, notes, diagnosis report PDF, parts, photos, quotation builder, invoice, offline payments, warranty)
  - phones, services and price matrix
  - inventory (stock moves, low stock, history)
  - customers, enquiries, reviews and FAQs, gallery, team, settings, reports
  - demo-data purge
- **Documents:** quotation, invoice and diagnosis PDFs, generated on the server and access-checked through RLS.
- **Integrations (built, disabled until credentials exist):** OpenAI assistant, Razorpay (order, verify, webhook), WhatsApp Business templates, Resend email.

## Non-functional requirements
- Mobile-first responsive design, keyboard accessible, visible focus, reduced-motion respected.
- Public pages are statically generated with 5-minute revalidation, and 3D code is lazy-loaded.
- Security: RLS on every table, server-side validation (Zod), rate limiting, idempotent bookings, file signature checks, HMAC payment verification, audit log, no secrets in the client.
- Honesty: no invented prices, reviews, contact details or claims. Demo data is labelled everywhere it appears.

## Out of scope / requires the owner
- Real business details, prices, photos and reviews.
- SMS phone verification (needs an SMS provider in Supabase Auth).
- Automatic Google review import (needs a Places API key, and Google's terms restrict display).
- Production deployment, domain, and paid API keys (need your approval).
