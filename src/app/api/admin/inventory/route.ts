import { z } from "zod";
import { requireApiAdmin, isSameOrigin } from "@/lib/api-auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { response } = await requireApiAdmin(request);
  if (response) return response;
  const result = await db.query(
    `select p.name,p.sku,p.barcode,p.category,v.id as variant_id,v.size,v.stock
       from public.products p join public.product_variants v on v.product_id=p.id
       where p.active=true order by p.name,v.size`,
  );
  return Response.json({ inventory: result.rows });
}

const adjustmentSchema = z.object({
  variantId: z.string().uuid(),
  change: z.number().int().min(-100000).max(100000).refine(value => value !== 0),
  reason: z.string().trim().min(3).max(240),
});

export async function PATCH(request: Request) {
  const { session, response } = await requireApiAdmin(request);
  if (response) return response;
  if (!isSameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
  const parsed = adjustmentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid inventory adjustment." }, { status: 400 });
  const { variantId, change, reason } = parsed.data;
  const client = await db.connect();
  try {
    await client.query("begin");
    const updated = await client.query(
      "update public.product_variants set stock=stock+$1 where id=$2 and stock+$1>=0 returning stock",
      [change,variantId],
    );
    if (!updated.rowCount) {
      await client.query("rollback");
      return Response.json({ error: "Variant not found or stock cannot become negative." }, { status: 409 });
    }
    await client.query(
      "insert into public.inventory_movements(variant_id,actor_user_id,change,reason) values($1,$2,$3,$4)",
      [variantId,session!.user.id,change,reason],
    );
    await client.query(
      "insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details) values($1,'inventory.adjusted','variant',$2,$3)",
      [session!.user.id,variantId,JSON.stringify({change,reason,newStock:updated.rows[0].stock})],
    );
    await client.query("commit");
    return Response.json({ stock: updated.rows[0].stock });
  } catch {
    await client.query("rollback");
    return Response.json({ error: "Inventory update failed." }, { status: 500 });
  } finally {
    client.release();
  }
}
