import { z } from "zod";
import { requireApiAdmin } from "@/lib/api-auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { response } = await requireApiAdmin(request);
  if (response) return response;
  const code = new URL(request.url).searchParams.get("code")?.trim();
  const parsed = z.string().min(6).max(80).safeParse(code);
  if (!parsed.success) return Response.json({ error: "Enter a valid barcode or SKU." }, { status: 400 });
  const result = await db.query(
    `select p.id,p.name,p.sku,p.barcode,p.category,p.price_inr as price,
            v.id as variant_id,v.size,v.stock
       from public.products p left join public.product_variants v on v.product_id=p.id
       where p.barcode=$1 or p.sku=$1 order by v.size`,
    [parsed.data],
  );
  if (!result.rowCount) return Response.json({ error: "No product found for that barcode or SKU." }, { status: 404 });
  return Response.json({ product: result.rows[0].id, variants: result.rows });
}
