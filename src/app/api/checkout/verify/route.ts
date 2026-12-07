import { createHmac, timingSafeEqual } from "node:crypto";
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
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return Response.json({ error: "Payment verification is not configured." }, { status: 503 });
  const { internalOrderId,razorpay_order_id,razorpay_payment_id,razorpay_signature } = parsed.data;
  const expected = createHmac("sha256",secret).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest("hex");
  const a=Buffer.from(expected),b=Buffer.from(razorpay_signature);
  if (a.length!==b.length || !timingSafeEqual(a,b)) return Response.json({ error: "Payment signature could not be verified." }, { status: 400 });

  const result = await db.query(
    `update public.orders set payment_status='PAID',status=case when status='PLACED' then 'CONFIRMED' else status end,
       razorpay_payment_id=$1,updated_at=now()
       where id=$2 and user_id=$3 and razorpay_order_id=$4 and payment_status='PENDING'
       returning order_number,status`,
    [razorpay_payment_id,internalOrderId,session!.user.id,razorpay_order_id],
  );
  if (!result.rowCount) {
    const existing = await db.query("select payment_status from public.orders where id=$1 and user_id=$2",[internalOrderId,session!.user.id]);
    if (existing.rows[0]?.payment_status === "PAID") return Response.json({ ok: true, alreadyVerified: true });
    return Response.json({ error: "Order could not be matched to this payment." }, { status: 409 });
  }
  return Response.json({ ok: true, order: result.rows[0] });
}
