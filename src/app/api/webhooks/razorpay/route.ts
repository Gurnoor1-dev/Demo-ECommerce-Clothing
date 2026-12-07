import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const signature = request.headers.get("x-razorpay-signature");
  if (!secret || !signature) return Response.json({ error: "Webhook is not configured." }, { status: 503 });
  const body = await request.text();
  const expected = createHmac("sha256",secret).update(body).digest("hex");
  const supplied = Buffer.from(signature);
  const calculated = Buffer.from(expected);
  if (supplied.length !== calculated.length || !timingSafeEqual(supplied,calculated)) {
    return Response.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let event: { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string } }; order?: { entity?: { id?: string } } } };
  try { event = JSON.parse(body); } catch { return Response.json({ error: "Invalid payload." }, { status: 400 }); }
  const payment = event.payload?.payment?.entity;
  const orderEntity = event.payload?.order?.entity;
  const razorpayOrderId = payment?.order_id || orderEntity?.id;
  if (!razorpayOrderId) return Response.json({ received: true });

  if (event.event === "payment.captured" || event.event === "order.paid") {
    const paidAmount = payment?.amount ?? orderEntity?.amount_paid;
    const currency = payment?.currency ?? orderEntity?.currency;
    if (typeof paidAmount === "number" && currency === "INR") {
      await db.query(
        `update public.orders set payment_status='PAID',status=case when status='PLACED' then 'CONFIRMED' else status end,
         razorpay_payment_id=coalesce($1,razorpay_payment_id),updated_at=now()
         where razorpay_order_id=$2 and amount_paise=$3 and currency=$4 and payment_status='PENDING'`,
        [payment?.id || null,razorpayOrderId,paidAmount,currency],
      );
    }
  } else if (event.event === "payment.failed") {
    const client = await db.connect();
    try {
      await client.query("begin");
      const order = await client.query("select id,user_id,payment_status from public.orders where razorpay_order_id=$1 for update",[razorpayOrderId]);
      if (order.rows[0]?.payment_status === "PENDING") {
        const items = await client.query("select variant_id,quantity from public.order_items where order_id=$1",[order.rows[0].id]);
        for (const item of items.rows) {
          await client.query("update public.product_variants set stock=stock+$1 where id=$2",[item.quantity,item.variant_id]);
          await client.query(
            "insert into public.inventory_movements(variant_id,order_id,actor_user_id,change,reason) values($1,$2,$3,$4,'Payment failed; reservation released')",
            [item.variant_id,order.rows[0].id,order.rows[0].user_id,item.quantity],
          );
        }
        await client.query("update public.orders set payment_status='FAILED',status='CANCELLED',updated_at=now() where id=$1",[order.rows[0].id]);
      }
      await client.query("commit");
    } catch {
      await client.query("rollback");
      return Response.json({ error: "Unable to process payment failure." }, { status: 500 });
    } finally { client.release(); }
  }
  return Response.json({ received: true });
}
