import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const signature = request.headers.get("x-razorpay-signature");
  if (!webhookSecret || !keyId || !keySecret || !signature) {
    return Response.json({ error: "Webhook is not configured." }, { status: 503 });
  }

  const body = await request.text();
  const expected = createHmac("sha256",webhookSecret).update(body).digest("hex");
  const supplied = Buffer.from(signature);
  const calculated = Buffer.from(expected);
  if (supplied.length !== calculated.length || !timingSafeEqual(supplied,calculated)) {
    return Response.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let event: {
    event?: string;
    payload?: {
      payment?: { entity?: { id?: string; order_id?: string; amount?: number; currency?: string } };
      order?: { entity?: { id?: string; amount_paid?: number; currency?: string } };
    };
  };
  try { event = JSON.parse(body); } catch { return Response.json({ error: "Invalid payload." }, { status: 400 }); }

  const payment = event.payload?.payment?.entity;
  const orderEntity = event.payload?.order?.entity;
  const razorpayOrderId = payment?.order_id || orderEntity?.id;
  if (!razorpayOrderId) return Response.json({ received: true });

  if (event.event === "payment.captured" || event.event === "order.paid") {
    const paidAmount = payment?.amount ?? orderEntity?.amount_paid;
    const currency = payment?.currency ?? orderEntity?.currency;
    if (typeof paidAmount === "number" && currency === "INR") {
      await markCaptured(razorpayOrderId,payment?.id || null,paidAmount,currency);
    }
  } else if (event.event === "payment.failed" && payment?.id) {
    // Razorpay can deliver a failure snapshot before a later capture event.
    // Fetch current payment state before releasing reserved inventory.
    try {
      const razorpay = new Razorpay({key_id:keyId,key_secret:keySecret});
      const current = await razorpay.payments.fetch(payment.id);
      if (current.status === "captured") {
        await markCaptured(razorpayOrderId,current.id,Number(current.amount),current.currency);
      } else if (current.status === "failed") {
        await releaseFailedOrder(razorpayOrderId);
      }
    } catch {
      return Response.json({ error: "Unable to reconcile payment state." }, { status: 502 });
    }
  }
  return Response.json({ received: true });
}

async function markCaptured(orderId:string,paymentId:string|null,amount:number,currency:string) {
  await db.query(
    `update public.orders set payment_status='PAID',status=case when status='PLACED' then 'CONFIRMED' else status end,
       razorpay_payment_id=coalesce($1,razorpay_payment_id),updated_at=now()
       where razorpay_order_id=$2 and amount_paise=$3 and currency=$4 and payment_status='PENDING'`,
    [paymentId,orderId,amount,currency],
  );
}

async function releaseFailedOrder(razorpayOrderId:string) {
  const client = await db.connect();
  try {
    await client.query("begin");
    const order = await client.query(
      "select id,user_id,payment_status from public.orders where razorpay_order_id=$1 for update",
      [razorpayOrderId],
    );
    if (order.rows[0]?.payment_status !== "PENDING") {
      await client.query("rollback");
      return;
    }
    const items = await client.query(
      "select variant_id,quantity from public.order_items where order_id=$1",
      [order.rows[0].id],
    );
    for (const item of items.rows) {
      await client.query("update public.product_variants set stock=stock+$1 where id=$2",[item.quantity,item.variant_id]);
      await client.query(
        "insert into public.inventory_movements(variant_id,order_id,actor_user_id,change,reason) values($1,$2,$3,$4,'Payment failed; reservation released')",
        [item.variant_id,order.rows[0].id,order.rows[0].user_id,item.quantity],
      );
    }
    await client.query(
      "update public.orders set payment_status='FAILED',status='CANCELLED',updated_at=now() where id=$1 and payment_status='PENDING'",
      [order.rows[0].id],
    );
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
