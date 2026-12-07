import { db } from "@/lib/db";
import { products as fallbackProducts, type CatalogProduct } from "@/lib/catalog";

export async function getStoreProducts(): Promise<CatalogProduct[]> {
  try {
    const result = await db.query(
      `select p.slug,p.name,p.category,p.description,p.price_inr as price,p.image_url as image,
              p.sku,p.barcode,coalesce(sum(v.stock),0)::int as stock,
              coalesce(json_agg(json_build_object('size',v.size,'stock',v.stock) order by v.size)
                filter(where v.id is not null),'[]'::json) as variants
         from public.products p left join public.product_variants v on v.product_id=p.id
         where p.active=true group by p.id order by p.created_at asc`,
    );
    return result.rows.map(row => {
      const variants = row.variants as {size:string;stock:number}[];
      return {
        slug:row.slug,name:row.name,category:row.category,description:row.description,
        price:Number(row.price),image:row.image || "",sku:row.sku,barcode:row.barcode,
        stock:Number(row.stock),sizes:variants.map(v=>v.size),variants,
      };
    });
  } catch {
    // Keep the public storefront readable if the database is temporarily unavailable.
    return fallbackProducts;
  }
}
