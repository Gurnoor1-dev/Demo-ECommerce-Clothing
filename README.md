# GURNOOR — Demo E-Commerce Clothing

Next.js App Router fashion demo with an editorial landing page, Men / Women / Teens / Kids / Shoes categories, eight sample products, images, stock and sold-out states, product details, contact, account placeholder and a protected admin dashboard concept.

## Vercel environment variables
Set these under Project Settings → Environment Variables. Do not commit secrets or expose them with NEXT_PUBLIC_.
- DATABASE_URL — PostgreSQL connection string
- RAZORPAY_KEY_ID — Razorpay Test Mode key ID
- RAZORPAY_KEY_SECRET — server-only Razorpay Test Mode secret
- RAZORPAY_WEBHOOK_SECRET — webhook signing secret
- ADMIN_PASSWORD — strong private admin password
- ADMIN_SESSION_SECRET — at least 32 random characters
- NEXT_PUBLIC_SITE_URL — deployed site URL

## Honest implementation status
The storefront and protected admin interface are visual/demo foundations. The admin order records and barcode lookup currently use illustrative in-page sample data; camera scanning, persistent order updates, product variant inventory, full cart persistence, customer authentication, checkout/payment APIs, Razorpay webhook handling and real order tracking are not yet connected. Do not use this as a live store or handle real customer data until these are implemented and tested.

Use Razorpay Test Mode only. No security audit or production readiness is claimed. Before production, implement database-backed orders and inventory transactions, verified Razorpay payments/webhooks, customer authentication, distributed rate limits, CSRF/origin protections, tests and an independent review against the 30-point security guide.