import { requireApiAdmin } from "@/lib/api-auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { response } = await requireApiAdmin(request);
  if (response) return response;
  const result = await db.query(
    `select u.id,u.name,u.email,u."createdAt" as joined_at,
            count(o.id)::int as order_count,
            coalesce(sum(o.amount_paise) filter(where o.payment_status='PAID'),0)::bigint as lifetime_paid_paise,
            max(o.created_at) as last_order_at
       from public."user" u left join public.orders o on o.user_id=u.id
       where u.role='customer'
       group by u.id order by u."createdAt" desc limit 200`,
  );
  return Response.json({ customers: result.rows });
}
