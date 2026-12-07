# GURNOOR — Demo E-Commerce Clothing

A Next.js App Router clothing storefront with Better Auth, Supabase PostgreSQL, customer order history, administrator operations, inventory management, barcode/SKU lookup, and Razorpay checkout integration.

## Stack
- Next.js App Router API routes (Node.js runtime)
- Better Auth email/password authentication; Supabase Auth is not used
- Supabase PostgreSQL via the server-only Transaction Pooler connection
- Razorpay server-created orders, client checkout and server-side signature/webhook verification
- Lucide icons and responsive, motion-aware storefront UI

## Vercel environment variables
Set these in Project Settings → Environment Variables. Keep every secret server-only; never add a `NEXT_PUBLIC_` prefix to credentials.
- `DATABASE_URL` — Supabase Transaction Pooler URI (port 6543, SSL required)
- `BETTER_AUTH_SECRET` — strong random secret (at least 32 bytes)
- `BETTER_AUTH_URL` — production site URL
- `NEXT_PUBLIC_SITE_URL` — public site URL
- `ADMIN_EMAIL` — exact email address that should receive the first administrator role when that user signs up
- `RAZORPAY_KEY_ID` — Razorpay Test Mode key ID
- `RAZORPAY_KEY_SECRET` — Razorpay Test Mode secret
- `RAZORPAY_WEBHOOK_SECRET` — webhook signing secret

For local development, copy `.env.example` to `.env.local`. Do not commit local environment files.

## Database
The initial schema and product seed are in `supabase/migrations/202612070001_initial_store_backend.sql`. It creates Better Auth tables, rate-limit storage, products, size-level variants, orders, order items, inventory movements and audit logs. Row Level Security is enabled and direct Data API access is revoked for these tables. The application uses the trusted server-side PostgreSQL connection for reads and writes.

The hosted Supabase project was provisioned and this schema has been applied. The migration file is committed for reproducibility.

## Administrator setup
1. Set `ADMIN_EMAIL` in Vercel to the email you will use for the store administrator.
2. Sign up using that exact email at `/sign-up` (or set it before creating the first account).
3. The server assigns the administrator role during Better Auth account creation. Admin routes and APIs independently verify the server-side session and role.
4. If that account already exists before `ADMIN_EMAIL` was configured, promote it once from the Supabase SQL editor using its exact email:
   `update public."user" set role='admin' where lower(email)=lower('your-admin-email');`

Do not use the old `ADMIN_PASSWORD` or `gurnoor_admin` cookie system; it has been retired.

## Current functional scope
- Email/password registration and sign-in with Better Auth, secure server sessions and database-backed rate limiting.
- Customer dashboard and database-backed order history.
- Product and size-level stock data seeded from the demo catalogue.
- Admin overview, product creation, size-level stock adjustments, order status/tracking updates, customer directory, camera barcode scanning, barcode/SKU lookup and printable Code 128 labels.
- Razorpay order creation with server-side price/stock checks, stock reservation, payment-signature verification and webhook handling for captured/failed payments.
- Cart remains device-local until checkout; checkout requires sign-in.

## Remaining setup / verification
- Add Razorpay Test Mode credentials and configure the Razorpay webhook URL as `https://demo-ecommerce-clothing.vercel.app/api/webhooks/razorpay`, subscribing to `payment.captured`, `payment.failed`, and `order.paid`.
- Set `ADMIN_EMAIL` to the intended admin email before creating that account.
- Email delivery notifications, refunds, automated abandoned-payment reservation expiry and production operational monitoring are not yet implemented.
- Run end-to-end tests with Razorpay Test Mode before accepting any real payments. No independent security audit or production-readiness certification is claimed.
