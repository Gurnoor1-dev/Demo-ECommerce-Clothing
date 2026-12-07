import Razorpay from "razorpay";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireApiUser, isSameOrigin } from "@/lib/api-auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

const checkoutSchema = z.object({
  items: z.array(z.object({ slug: z.string().min(2).max(100), size: z.string().min(1).max(30), quantity: z.number().int().min(1).max(10) })).min(1).max(20),
  address: z.object({
    name: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(8).max(20),
    line1: z.string().trim().min(4).max(180),
    line2: z.string().trim().max(180).optional(),
    city: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(80),
    postalCode: z.string().trim().min(4).max(12),
  }),
});

export async function POST(request: Request) {
  const { session, response } = await requireApiUser(request);
  if (response) return response;
  if (!isSameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
  const parsed = checkoutSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Check your cart and delivery details.", details: parsed.error.flatten() }, { status: 400 });
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return Response.json({ error: "Online checkout is not configured yet." }, { status: 503 });

  const orderId = randomUUID();
  const orderNumber = `GR-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0,6).toUpperCase()}`;
  const client = await db.connect();
  let amountPaise = 0;
  try {
    await client.query("begin");
    const locked = [];
    for (const item of parsed.data.items) {
      const found = await client.query(
        `select p.id as product_id,p.name,p.sku,p.price_inr,v.id as variant_id,v.size,v.stock
           from public.products p join public.product_variants v on v.product_id=p.id
           where p.slug=$1 and v.size=$2 and p.active=true for update of v`,
        [item.slug,item.size],
      );
      if (!found.rowCount || found.rows[0].stock < item.quantity) throw new Error(`Insufficient stock for ${item.slug} (${item.size}).`);
      const row = found.rows[0];
      const unitPrice = Math.round(Number(row.price_inr) * 100);
      amountPaise += unitPrice * item.quantity;
      locked.push({ ...row, quantity: item.quantity, unitPrice });
    }
    await client.query(
      `insert into public.orders(id,order_number,user_id,status,payment_status,amount_paise,shipping_address)
       values($1,$2,$3,'PLACED','PENDING',$4,$5)`,
      [orderId,orderNumber,session!.user.id,amountPaise,JSON.stringify(parsed.data.address)],
    );
    for (const item of locked) {
      await client.query("update public.product_variants set stock=stock-$1 where id=$2",[item.quantity,item.variant_id]);
      await client.query(
        `insert into public.order_items(order_id,product_id,variant_id,product_name,sku,size,quantity,unit_price_paise)
         values($1,$2,$3,$4,$5,$6,$7,$8)`,
        [orderId,item.product_id,item.variant_id,item.name,item.sku,item.size,item.quantity,item.unitPrice],
      );
      await client.query(
        "insert into public.inventory_movements(variant_id,order_id,actor_user_id,change,reason) values($1,$2,$3,$4,$5)",
        [item.variant_id,orderId,session!.user.id,-item.quantity,"Reserved for checkout"],
      );
    }
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    client.release();
    const message = error instanceof Error ? error.message : "Unable to reserve inventory.";
    return Response.json({ error: message }, { status: 409 });
  }
  client.release();

  try {
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const paymentOrder = await razorpay.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: orderNumber,
      notes: { internalOrderId: orderId, customerId: session!.user.id },
    });
    await db.query("update public.orders set razorpay_order_id=$1,updated_at=now() where id=$2",[paymentOrder.id,orderId]);
    return Response.json({
      orderId,
      orderNumber,
      razorpayOrderId: paymentOrder.id,
      amount: amountPaise,
      currency: "INR",
      keyId,
    },{status:201});
  } catch {
    await releaseReservedOrder(orderId,session!.user.id);
    return Response.json({ error: "Payment provider could not create an order. Your reserved stock has been released." }, { status:502 });
  }
}

async function releaseReservedOrder(orderId: string, actorId: string) {
  const client = await db.connect();
  try {
    await client.query("begin");
    const order = await client.query("select payment_status from public.orders where id=$1 for update",[orderId]);
    if (order.rows[0]?.payment_status !== "PENDING") { await client.query("rollback"); return; }
    const items = await client.query("select variant_id,quantity from public.order_items where order_id=$1",[orderId]);
    for (const item of items.rows) {
      await client.query("update public.product_variants set stock=stock+$1 where id=$2",[item.quantity,item.variant_id]);
      await client.query(
        "insert into public.inventory_movements(variant_id,order_id,actor_user_id,change,reason) values($1,$2,$3,$4,'Payment order creation failed; reservation released')",
        [item.variant_id,orderId,actorId,item.quantity],
      );
    }
    await client.query("update public.orders set payment_status='FAILED',status='CANCELLED',updated_at=now() where id=$1",[orderId]);
    await client.query("commit");
  } catch {
    await client.query("rollback");
  } finally { client.release(); }
}
