import { z } from "zod";
import { requireApiAdmin, isSameOrigin } from "@/lib/api-auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { response } = await requireApiAdmin(request);
  if (response) return response;
  const result = await db.query(
    `select p.id,p.slug,p.name,p.category,p.description,p.image_url as image,p.price_inr as price,
            p.sku,p.barcode,p.active,
            coalesce(json_agg(json_build_object('id',v.id,'size',v.size,'stock',v.stock)
              order by v.size) filter(where v.id is not null),'[]'::json) as variants
       from public.products p left join public.product_variants v on v.product_id=p.id
       group by p.id order by p.created_at desc`,
  );
  return Response.json({ products: result.rows });
}

const productSchema = z.object({
  slug: z.string().trim().min(2).max(100).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2).max(60),
  description: z.string().max(2000).default(""),
  image: z.string().url().max(1000).optional().or(z.literal("")),
  price: z.number().finite().min(0).max(1000000),
  sku: z.string().trim().min(2).max(80),
  barcode: z.string().trim().min(6).max(80),
  variants: z.array(z.object({ size: z.string().trim().min(1).max(30), stock: z.number().int().min(0).max(100000) })).min(1).max(30),
});

export async function POST(request: Request) {
  const { session, response } = await requireApiAdmin(request);
  if (response) return response;
  if (!isSameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
  const parsed = productSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid product details.", details: parsed.error.flatten() }, { status: 400 });
  const p = parsed.data;
  const client = await db.connect();
  try {
    await client.query("begin");
    const created = await client.query(
      `insert into public.products(slug,name,category,description,image_url,price_inr,sku,barcode)
       values($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
      [p.slug,p.name,p.category,p.description,p.image || null,p.price,p.sku,p.barcode],
    );
    for (const variant of p.variants) {
      await client.query(
        "insert into public.product_variants(product_id,size,stock) values($1,$2,$3)",
        [created.rows[0].id,variant.size,variant.stock],
      );
    }
    await client.query(
      "insert into public.audit_logs(actor_user_id,action,entity_type,entity_id,details) values($1,'product.created','product',$2,$3)",
      [session!.user.id,created.rows[0].id,JSON.stringify({slug:p.slug,sku:p.sku})],
    );
    await client.query("commit");
    return Response.json({ id: created.rows[0].id }, { status: 201 });
  } catch (error) {
    await client.query("rollback");
    const message = error instanceof Error && error.message.includes("duplicate") ? "Slug, SKU or barcode already exists." : "Unable to create product.";
    return Response.json({ error: message }, { status: 409 });
  } finally {
    client.release();
  }
}
