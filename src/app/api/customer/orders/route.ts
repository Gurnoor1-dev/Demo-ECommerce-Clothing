import { requireApiUser } from "@/lib/api-auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { session, response } = await requireApiUser(request);
  if (response) return response;
  const result = await db.query(
    `select o.id,o.order_number,o.status,o.payment_status,o.amount_paise,o.currency,
            o.tracking_code,o.created_at,
            coalesce(json_agg(json_build_object('name',i.product_name,'sku',i.sku,'size',i.size,
              'quantity',i.quantity,'unit_price_paise',i.unit_price_paise))
              filter (where i.id is not null),'[]'::json) as items
       from public.orders o left join public.order_items i on i.order_id=o.id
       where o.user_id=$1 group by o.id order by o.created_at desc`,
    [session!.user.id],
  );
  return Response.json({ orders: result.rows });
}
