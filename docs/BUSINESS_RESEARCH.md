# Business Research

_Last updated: 2026-12-26_

## 1. Primary source: Google share link

Link: https://share.google/DF5MrF37cWna0UpUg

| Attempt | Result |
|---|---|
| Direct HTTP fetch | 302 redirect to `https://www.google.com/share.google?q=DF5MrF37cWna0UpUg`, which returns only a Google Search access-error notice. The notice links to a Google search for **"The Gadgets Solutions"**. |
| Browser (Claude in Chrome) | Not possible: the browser extension was not connected. |
| Public web search: "The Gadgets Solutions" Mysuru | No listing found. Results were businesses with similar names in the UK, USA and Philippines (not this business). |

### Working assumption (UNVERIFIED)
- Business name: **The Gadgets Solutions**, in **Mysuru, Karnataka**. This is inferred from the project folder name and the search term in Google's error page. It needs confirmation from the owner.

## 2. Verified business details

**Update 2026-12-27:** the business owner supplied verified details. They are stored in the `business_settings` table (migration `20261227000012_verified_business_profile.sql`) and editable in Admin → Settings:

| Field | Verified value (owner-supplied) |
|---|---|
| Business name | The Gadgets Solutions |
| Address | No. 45/1, Bannur Road, opposite Teresian College, Shakti Nagar, Shakthinagar, Mysuru, Karnataka 570029, India (stored exactly as supplied) |
| Phone | +91 70905 20418 |
| Opening hours | Every day, 9 AM to 10 PM |
| Google Maps | https://share.google/QIucv3ZOx8I07AzaR (used for "Get directions") |

Still **not provided** (shown as "not yet published", never invented): email, WhatsApp number, embedded map, Place ID, photos, reviews, prices, warranty terms. Booking time slots remain demo values within opening hours.

The table below records the original placeholder status (before the owner's update).

| Field | Status | Placeholder |
|---|---|---|
| Legal / display name | UNVERIFIED ("The Gadgets Solutions") | `BUSINESS_NAME` |
| Address | MISSING | `BUSINESS_ADDRESS` |
| Google Maps location / Place ID | MISSING | `GOOGLE_PLACE_ID`, `BUSINESS_LAT`, `BUSINESS_LNG` |
| Phone number(s) | MISSING | `BUSINESS_PHONE` |
| WhatsApp number | MISSING | `BUSINESS_WHATSAPP` |
| Email | MISSING | `BUSINESS_EMAIL` |
| Opening hours | MISSING | `business_settings.opening_hours` |
| Brands supported | From the brief (not verified against the profile): Apple, Samsung, OnePlus, Vivo, Oppo, Xiaomi, Redmi, Realme, Google Pixel | seed data |
| Services offered | From the brief (not verified against the profile) | seed data |
| Rating / review count | MISSING | none shown until real data exists |
| Reviews | MISSING | admin-managed + link to the Google profile |
| Shop / repair photographs | MISSING | admin upload (gallery_images) |
| Doorstep pickup offered? | UNKNOWN | feature flag `pickup_enabled` (default off) |
| Service area | UNKNOWN | `business_settings.service_area` |
| Warranty terms | UNKNOWN | configured per service by admin |
| Prices | UNKNOWN | none; shows "Contact us for a quotation" |
| Years in business, certifications, technicians | UNKNOWN | omitted until provided |

## 3. Design reference: irevivecare.com

An independent Apple repair shop in Bengaluru (iPhone/iPad/Mac/Watch). It is used for structure only; no content is copied.

- **Homepage order:** header with phone CTA → hero slider (3 CTAs) → about → 4 trust cards (quality parts, certified technicians, transparent pricing, doorstep pickup) → service cards → 4-step process (Book → Pick up → Fix → Deliver) → closing CTA → 3 testimonials → 4-item FAQ → contact block → footer with a non-affiliation disclaimer.
- **Navigation:** Home, About, Services (dropdown per device), Contact, phone button.
- **Booking:** no real form. All CTAs go to a contact page, and several point to a staging host. **Our differentiator:** a real multi-step booking flow, price estimator and tracking.
- **FAQ themes worth covering:** part quality, repair duration, pickup/delivery, warranty.
- **Gaps to beat:** no hours, no map, no contact form, no prices, no tracking, generic testimonials, no per-service pages.

**Our positioning differs:** smartphone-only (multi-brand), not Apple computers.

## 4. Information requested from the owner

1. The correct Google Maps URL (`https://maps.app.goo.gl/...` or `https://www.google.com/maps/place/...`), or screenshots of the Business Profile.
2. Confirmation of business name, address, phone, WhatsApp, email and hours.
3. Whether doorstep pickup is offered, and in which areas.
4. Price list (per model / part grade) and warranty terms, if they should be shown.
5. Real shop and repair photographs, and the logo.
6. Whether online payments (Razorpay) are wanted.

## 5. Sources
- https://share.google/DF5MrF37cWna0UpUg (blocked; see above)
- https://irevivecare.com/
