import { z } from "zod";
import { requireApiAdmin, isSameOrigin } from "@/lib/api-auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { response } = await requireApiAdmin(request);
  if (response) return response;
  const result = await db.query(
    `select o.id,o.order_number,o.status,o.payment_status,o.amount_paise,o.created_at,o.tracking_code,
            u.name as customer_name,u.email as customer_email,
            coalesce(json_agg(json_build_object('name',i.product_name,'sku',i.sku,'size',i.size,'quantity',i.quantity))
              filter(where i.id is not null),'[]'::json) as items
       from public.orders o join public."user" u on u.id=o.user_id
       left join public.order_items i on i.order_id=o.id
       group by o.id,u.name,u.email order by o.created_at desc limit 100`,
  );
  return Response.json({ orders: result.rows });
}

const updateSchema = z.object({
  orderId: z.string().uuid(),
  status: z.enum(["PLACED","CONFIRMED","PROCESSING","PACKED","SHIPPED","OUT_FOR_DELIVERY","DELIVERED","CANCELLED"]),
  trackingCode: z.string().trim().max(100).optional(),
});

export async function PATCH(request: Request) {
  const { session, response } = await requireApiAdmin(request);
  if (response) return response;
  if (!isSameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid order update." }, { status: 400 });
  const { orderId,status,trackingCode } = parsed.data;
  const result = await db.query(
    `update public.orders set status=$1,tracking_code=coalesce($2,tracking_code),updated_at=now()
       where id=$3 and not (payment_status='PENDING' and $1 in ('CONFIRMED','PROCESSING','PACKED','SHIPPED','OUT_FOR_DELIVERY','DELIVERED','CANCELLED'))
       returning order_number,status`,
    [status,trackingCode || null,orderId],
  );
  if (!result.rowCount) return Response.json({ error: "Order not found or payment is not complete." }, { status: 409 });
  await db.query(
    "insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details) values($1,'order.status_updated','order',$2,$3)",
    [session!.user.id,orderId,JSON.stringify({status,trackingCode:trackingCode || null})],
  );
  return Response.json({ order: result.rows[0] });
}
