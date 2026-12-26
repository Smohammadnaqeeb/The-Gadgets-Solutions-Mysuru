# API Documentation

All endpoints are same-origin, take and return JSON unless stated otherwise, and validate input with Zod on the server.

## Public
### `POST /api/track`
Body: `{ "reference": "TGS-2612-ABC234", "phone": "98765 43210" }`
- **200** `{ result }`, where `result.kind` is `"booking"` or `"repair"` (see `src/lib/tracking/types.ts`).
- **400** invalid input. **404** not found *or* wrong phone (deliberately the same response). **429** rate limited (20 per 10 minutes per IP, 8 per 10 minutes per reference). **503** database unavailable.
- Never returns internal notes or technician notes.

### `POST /api/warranty`
Body: `{ "reference": "WR-2026-00001" }`
- **200** `{ result: { reference, status, start_date, end_date, coverage, terms, device, service } }`. No personal data.
- **404**, **429** (20 per 10 minutes).

### `POST /api/assistant`
Body: `{ "messages": [{ "role": "user" | "assistant", "content": "..." }] }` (at most 16 messages, 1,000 characters each)
- **200** `{ reply }`. **503** when the feature is disabled or there is no `OPENAI_API_KEY`. **429** (20 per 10 minutes). **502** upstream error.

## Authenticated
### `GET /api/documents/:type/:id`
`type` is `quotation`, `invoice` or `diagnosis` (staff only). Returns `application/pdf`. Records are read through the caller's session, so RLS applies. **401** signed out, **404** not found or not permitted.

### `POST /api/payments/order`
Body: `{ "invoiceId": "<uuid>" }` (customer must own an issued invoice with a balance)
- **200** `{ orderId, amount, currency, keyId, name, description }`. The amount is computed on the server.
- **503** online payments disabled or Razorpay not configured.

### `POST /api/payments/verify`
Body: the Razorpay Checkout handler response `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }`. Marks the payment captured only if the HMAC signature is valid and the payment belongs to the caller.

## Webhooks
### `POST /api/webhooks/razorpay`
- Verifies the `X-Razorpay-Signature` header over the raw body with `RAZORPAY_WEBHOOK_SECRET`.
- Handles `payment.captured`, `payment.authorized` and `payment.failed`, idempotently, and checks the amount.
- Configure it in the Razorpay Dashboard: `https://<domain>/api/webhooks/razorpay`.

## Server actions (forms)
| Area | File |
|---|---|
| Booking | `src/app/booking/actions.ts` → `createBooking` (rate limited 5 per 10 minutes per IP and 3 per hour per phone, honeypot, idempotency key) |
| Contact | `src/app/contact/actions.ts` → `submitEnquiry` (4 per 15 minutes) |
| Auth | `src/app/(auth)/actions.ts` → sign in (10 per 10 minutes per IP, 8 per email), sign up, reset, update password; redirects are same-site only |
| Account | `src/app/account/actions.ts` → respond to quotation, link guest booking (5 per hour per user), update profile |
| Admin | `src/app/admin/**/actions.ts`, `manage-actions.ts` → every action re-checks the role and runs under RLS |

## Auth routes
`GET /auth/confirm?token_hash=…&type=…&next=/…` handles email confirmation and password-recovery links.
