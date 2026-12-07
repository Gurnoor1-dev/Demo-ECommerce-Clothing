import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import { z } from "zod";
import { requireApiUser, isSameOrigin } from "@/lib/api-auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

const schema = z.object({
  internalOrderId: z.string().uuid(),
  razorpay_order_id: z.string().min(5).max(100),
  razorpay_payment_id: z.string().min(5).max(100),
  razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/i),
});

export async function POST(request: Request) {
  const { session, response } = await requireApiUser(request);
  if (response) return response;
  if (!isSameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid payment verification payload." }, { status: 400 });

  const keyId = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !secret) return Response.json({ error: "Payment verification is not configured." }, { status: 503 });

  const { internalOrderId,razorpay_order_id,razorpay_payment_id,razorpay_signature } = parsed.data;
  const expected = createHmac("sha256",secret).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest("hex");
  const a=Buffer.from(expected),b=Buffer.from(razorpay_signature);
  if (a.length!==b.length || !timingSafeEqual(a,b)) return Response.json({ error: "Payment signature could not be verified." }, { status: 400 });

  const ownedOrder = await db.query(
    "select amount_paise from public.orders where id=$1 and user_id=$2 and razorpay_order_id=$3 and payment_status='PENDING'",
    [internalOrderId,session!.user.id,razorpay_order_id],
  );
  if (!ownedOrder.rowCount) {
    const existing = await db.query("select payment_status from public.orders where id=$1 and user_id=$2",[internalOrderId,session!.user.id]);
    if (existing.rows[0]?.payment_status === "PAID") return Response.json({ ok: true, alreadyVerified: true });
    return Response.json({ error: "Order could not be matched to this payment." }, { status: 409 });
  }

  try {
    const razorpay = new Razorpay({key_id:keyId,key_secret:secret});
    const payment = await razorpay.payments.fetch(razorpay_payment_id);
    if (payment.order_id !== razorpay_order_id || Number(payment.amount) !== Number(ownedOrder.rows[0].amount_paise) || payment.currency !== "INR") {
      return Response.json({ error: "Payment details do not match this order." }, { status: 400 });
    }
    if (payment.status !== "captured") {
      return Response.json({ error: "Payment is not captured yet. The order will confirm after capture." }, { status: 409 });
    }
  } catch {
    return Response.json({ error: "Unable to verify payment with Razorpay right now." }, { status: 502 });
  }

  const result = await db.query(
    `update public.orders set payment_status='PAID',status=case when status='PLACED' then 'CONFIRMED' else status end,
       razorpay_payment_id=$1,updated_at=now()
       where id=$2 and user_id=$3 and razorpay_order_id=$4 and amount_paise=$5 and payment_status='PENDING'
       returning order_number,status`,
    [razorpay_payment_id,internalOrderId,session!.user.id,razorpay_order_id,Number(ownedOrder.rows[0].amount_paise)],
  );
  if (!result.rowCount) return Response.json({ error: "Payment was verified but the order state changed. Contact support." }, { status: 409 });
  return Response.json({ ok: true, order: result.rows[0] });
}
