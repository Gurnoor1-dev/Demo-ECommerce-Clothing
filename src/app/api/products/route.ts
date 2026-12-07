import { db } from "@/lib/db";

export const runtime = "nodejs";
export const revalidate = 0;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category");
  const values: unknown[] = [];
  let where = "where p.active = true";
  if (category) {
    values.push(category);
    where += " and lower(p.category) = lower($1)";
  }
  const result = await db.query(
    `select p.id, p.slug, p.name, p.category, p.description, p.image_url as image,
            p.price_inr as price, p.sku, p.barcode,
            coalesce(json_agg(json_build_object('id',v.id,'size',v.size,'stock',v.stock)
              order by v.size) filter (where v.id is not null), '[]'::json) as variants,
            coalesce(sum(v.stock),0)::int as stock
       from public.products p
       left join public.product_variants v on v.product_id=p.id
       ${where}
       group by p.id
       order by p.created_at asc`,
    values,
  );
  return Response.json({ products: result.rows });
}
