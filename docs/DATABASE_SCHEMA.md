# Database Schema

Migrations are in `supabase/migrations` (applied in order) and demo data is in `supabase/seed.sql`. Generated types: `src/types/database.ts` (`npm run db:types`).

## Conventions
- **Money** is integer paise (`bigint`), so ₹1,200 is stored as `120000`.
- **Timestamps:** `created_at` and `updated_at` (the latter set by a trigger).
- **Demo rows:** `is_demo = true` marks seeded demonstration data, which the UI labels. `catalog_prices.is_demo` reflects only the price row.
- **Phone numbers** are normalised to `+91XXXXXXXXXX` (`normalize_phone()`, mirrored in `src/lib/validations/phone.ts`).

## Migrations
| # | Purpose |
|---|---|
| 0001–0007 | Foundations, identity and roles, catalogue, operations, RLS, server functions, storage |
| 0008–0010 | Workflow functions, reports, demo flag on prices |
| 0011 | Pre-launch hardening: profile email managed by Auth (staff-grant hijack fix); quotation integrity (status, approval and totals enforced in the database); append-only status history; transactional owner-only `purge_demo_data()`; settings keys for logo, terms and privacy |

## Tables (31)
| Group | Tables |
|---|---|
| Identity | `profiles` (1:1 auth user, no role column), `customers` (guests have `profile_id` NULL), `administrators` (`is_owner`), `technicians` |
| Catalogue | `phone_brands`, `phone_models`, `repair_services` (component, symptoms, steps, defaults), `model_repair_services` (availability), `repair_options` (part grades), `service_prices` (unique per model-service-option, NULL option = base price) |
| Content | `business_settings` (key/value JSON, `is_public`), `faqs`, `reviews`, `gallery_images` |
| Bookings and repairs | `bookings` (reference, idempotency key, contact snapshot, quoted price snapshot), `repair_jobs` (same reference as the booking), `repair_status_history` (written by trigger), `repair_notes` (`is_customer_visible`), `diagnosis_reports` (internal `technician_notes` plus a `customer_summary`) |
| Money | `quotations`, `quotation_items` (generated `line_total`, totals kept by trigger), `invoices` (line-item snapshot), `payments` (invoice and job payment status kept by trigger), `warranties` |
| Stock | `inventory` (quantity can't go below 0), `inventory_compatible_models`, `inventory_transactions` (the only way stock changes, via trigger), `repair_parts` (trigger deducts and returns stock) |
| System | `contact_enquiries`, `notification_logs`, `audit_logs` (trigger on 19 tables), `rate_limits`, `document_counters` |

The view **`catalog_prices`** (`security_invoker`) is the flattened price list the estimator, service pages and assistant read.

## Row Level Security (summary)
- **Anonymous visitors:** active catalogue rows, published content and public settings only.
- **Customers:** their own customer, booking, repair, non-draft quotation, invoice, payment and warranty rows. They see only *customer-visible* notes, and can never read diagnosis reports.
- **Technicians:** jobs assigned to them and those jobs' records, plus inventory (read). Triggers stop them reassigning jobs, changing customer or payment fields, changing a sent quotation (only draft → sent is allowed), or rewriting status history (only the customer note can be added). Quotation totals are always recomputed from line items.
- **Administrators:** full access. Only **owners** can write `administrators`.
- **Direct inserts are blocked** for bookings (use `create_booking`), notification logs, audit logs and rate limits.
- **Storage:** `public-media` is publicly readable and admin-writable. `repair-photos` is private and available to admins and the assigned technician (path `<job_id>/…`).

## Functions (RPC)
| Function | Who | Purpose |
|---|---|---|
| `create_booking(p, profile)` | service | Validated, idempotent, duplicate-guarded booking with price snapshot |
| `track_repair(ref, phone)` | service | Customer-safe tracking payload (reference + phone must match) |
| `verify_warranty(ref)` | service | Public warranty status, no personal data |
| `link_guest_booking(profile, ref, phone)` | service | Proof-based merge of guest history |
| `convert_booking_to_job(booking, tech)` | admin | Creates a repair job with the same reference |
| `respond_to_quotation(id, approve)` | owning customer | Online approval |
| `create_invoice_from_quotation(id)` | admin | Draft invoice from an approved quotation |
| `issue_warranty(job, days, coverage, terms)` | admin | Only for completed repairs |
| `next_document_number(type)` | staff | `QT-` / `INV-` / `WR-YYYY-00001` |
| `dashboard_stats(include_demo)`, `report_data(days, include_demo)` | admin | Live figures |
| `find_confirmed_user(email)` | admin | Look up a confirmed sign-in email when granting staff roles |
| `purge_demo_data()` | owner | Remove demo rows in one transaction, keeping real data |
| `is_admin`, `is_owner`, `is_staff`, `current_technician_id`, `current_customer_id`, `current_app_role` | any | Role helpers (SECURITY DEFINER) |

## Tests
`supabase/tests/database/*.test.sql` (pgTAP, `npm run test:db`): 81 assertions covering:
- RLS isolation across every customer-facing table
- role escalation, including the profile-email hijack
- booking validation and idempotency, and tracking privacy
- quotation, warranty and history integrity, and technician limits
- the demo purge
