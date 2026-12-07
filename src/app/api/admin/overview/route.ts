import { requireApiAdmin } from "@/lib/api-auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { response } = await requireApiAdmin(request);
  if (response) return response;
  const [orders, products, customers, stock] = await Promise.all([
    db.query("select count(*)::int as total, count(*) filter(where payment_status='PAID')::int as paid, count(*) filter(where status not in ('DELIVERED','CANCELLED'))::int as active from public.orders"),
    db.query("select count(*)::int as total from public.products where active=true"),
    db.query("select count(*)::int as total from public.\"user\" where role='customer'"),
    db.query("select coalesce(sum(stock),0)::int as units, count(*) filter(where stock=0)::int as out_of_stock from public.product_variants"),
  ]);
  return Response.json({
    orders: orders.rows[0],
    products: products.rows[0],
    customers: customers.rows[0],
    inventory: stock.rows[0],
  });
}
