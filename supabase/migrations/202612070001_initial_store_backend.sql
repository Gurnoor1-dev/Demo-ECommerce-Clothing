-- GURNOOR store backend: Better Auth identity + server-only commerce data.
-- All application access is performed by the trusted Next.js server using DATABASE_URL.
create extension if not exists pgcrypto;

create table if not exists public."user" (
  id text primary key, name text not null, email text not null unique,
  "emailVerified" boolean not null default false, image text,
  role text not null default 'customer' check (role in ('customer','admin')),
  "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null default now()
);
create table if not exists public.session (
  id text primary key, "expiresAt" timestamptz not null, token text not null unique,
  "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null default now(),
  "ipAddress" text, "userAgent" text, "userId" text not null references public."user"(id) on delete cascade
);
create index if not exists session_user_id_idx on public.session("userId");
create table if not exists public.account (
  id text primary key, "accountId" text not null, "providerId" text not null,
  "userId" text not null references public."user"(id) on delete cascade,
  "accessToken" text, "refreshToken" text, "idToken" text,
  "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz,
  scope text, password text, "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index if not exists account_user_id_idx on public.account("userId");
create table if not exists public.verification (
  id text primary key, identifier text not null, value text not null,
  "expiresAt" timestamptz not null, "createdAt" timestamptz default now(), "updatedAt" timestamptz default now()
);
create index if not exists verification_identifier_idx on public.verification(identifier);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(), slug text not null unique, name text not null,
  category text not null, description text not null default '', image_url text,
  price_inr numeric(10,2) not null check (price_inr >= 0), sku text not null unique,
  barcode text not null unique, active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
  size text not null, stock integer not null default 0 check (stock >= 0), unique(product_id, size)
);
create index if not exists product_variants_product_idx on public.product_variants(product_id);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(), order_number text not null unique,
  user_id text not null references public."user"(id),
  status text not null default 'PLACED' check (status in ('PLACED','CONFIRMED','PROCESSING','PACKED','SHIPPED','OUT_FOR_DELIVERY','DELIVERED','CANCELLED')),
  payment_status text not null default 'PENDING' check (payment_status in ('PENDING','PAID','FAILED','REFUNDED')),
  amount_paise bigint not null check (amount_paise >= 0), currency text not null default 'INR',
  razorpay_order_id text unique, razorpay_payment_id text, shipping_address jsonb not null,
  tracking_code text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists orders_user_created_idx on public.orders(user_id, created_at desc);
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id), variant_id uuid not null references public.product_variants(id),
  product_name text not null, sku text not null, size text not null, quantity integer not null check (quantity > 0),
  unit_price_paise bigint not null check (unit_price_paise >= 0)
);
create index if not exists order_items_order_idx on public.order_items(order_id);
create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(), variant_id uuid not null references public.product_variants(id),
  order_id uuid references public.orders(id) on delete set null, actor_user_id text references public."user"(id) on delete set null,
  change integer not null, reason text not null, created_at timestamptz not null default now()
);
create index if not exists inventory_movements_variant_idx on public.inventory_movements(variant_id, created_at desc);
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(), actor_user_id text references public."user"(id) on delete set null,
  action text not null, entity_type text not null, entity_id text, details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on public.audit_logs(created_at desc);

create table if not exists public."rateLimit" (
  id text primary key, key text not null unique, count integer not null default 0,
  "lastRequest" bigint not null
);
alter table public."rateLimit" enable row level security;
revoke all on public."rateLimit" from anon, authenticated;

alter table public."user" enable row level security;
alter table public.session enable row level security;
alter table public.account enable row level security;
alter table public.verification enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.audit_logs enable row level security;
revoke all on public."user", public.session, public.account, public.verification, public.products,
  public.product_variants, public.orders, public.order_items, public.inventory_movements, public.audit_logs
  from anon, authenticated;

insert into public.products(slug,name,category,description,price_inr,image_url,sku,barcode) values
('studio-overshirt','Studio Cotton Overshirt','Men','A relaxed layer cut from substantial brushed cotton, finished with a clean collar and considered utility pockets.',3490,'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=900&q=85','GR-M-001','890100000001'),
('everyday-knit','Everyday Rib Knit','Women','A softly structured rib-knit essential with a flattering straight silhouette.',2290,'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=900&q=85','GR-W-002','890100000002'),
('wide-leg-trouser','Tailored Wide-Leg Trouser','Women','Fluid tailoring with a high-rise waist and an easy full-length drape.',3890,'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=900&q=85','GR-W-003','890100000003'),
('club-hoodie','Club Fleece Hoodie','Teens','An everyday heavyweight fleece hoodie with a relaxed fit.',2690,'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=85','GR-T-004','890100000004'),
('mini-weekender','Mini Weekender Set','Kids','A soft two-piece set designed for all-day comfort and easy layering.',1990,'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=900&q=85','GR-K-005','890100000005'),
('court-low','Court Low Sneaker','Shoes','A pared-back court silhouette with a cushioned footbed and tonal detailing.',4990,'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85','GR-S-006','890100000006'),
('linen-shirt','Relaxed Linen Shirt','Men','Breathable linen-blend fabric, an easy shape and subtle texture.',3190,'https://images.unsplash.com/photo-1603252110481-7ba873bf42ab?auto=format&fit=crop&w=900&q=85','GR-M-007','890100000007'),
('canvas-tote','Everyday Canvas Tote','Accessories','A durable everyday carryall with reinforced handles.',990,'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=900&q=85','GR-A-008','890100000008')
on conflict(slug) do nothing;

insert into public.product_variants(product_id,size,stock)
select p.id,v.size,v.stock from (values
('studio-overshirt','S',18),('studio-overshirt','M',18),('studio-overshirt','L',18),('studio-overshirt','XL',18),
('everyday-knit','XS',0),('everyday-knit','S',0),('everyday-knit','M',0),('everyday-knit','L',0),
('wide-leg-trouser','XS',9),('wide-leg-trouser','S',9),('wide-leg-trouser','M',9),('wide-leg-trouser','L',9),
('club-hoodie','S',12),('club-hoodie','M',12),('club-hoodie','L',12),
('mini-weekender','2Y',6),('mini-weekender','4Y',6),('mini-weekender','6Y',6),('mini-weekender','8Y',6),
('court-low','UK 6',4),('court-low','UK 7',4),('court-low','UK 8',4),('court-low','UK 9',4),
('linen-shirt','S',0),('linen-shirt','M',0),('linen-shirt','L',0),('linen-shirt','XL',0),
('canvas-tote','One size',25)
) as v(slug,size,stock) join public.products p on p.slug=v.slug
on conflict(product_id,size) do nothing;

-- Cover foreign-key lookups used by admin audit, order and inventory screens.
create index if not exists audit_logs_actor_user_idx on public.audit_logs(actor_user_id);
create index if not exists inventory_movements_actor_user_idx on public.inventory_movements(actor_user_id);
create index if not exists inventory_movements_order_idx on public.inventory_movements(order_id);
create index if not exists order_items_product_idx on public.order_items(product_id);
create index if not exists order_items_variant_idx on public.order_items(variant_id);
