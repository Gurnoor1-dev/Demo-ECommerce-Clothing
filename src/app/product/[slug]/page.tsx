import { notFound } from "next/navigation";
import { Header, Footer } from "@/components/store";
import ProductActions from "@/components/product-actions";
import { products } from "@/lib/catalog";

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = products.find(x => x.slug === slug);
  if (!p) notFound();
  return <><Header/><main className="container product-detail">
    <div className="detail-image"><img src={p.image} alt={p.name}/></div>
    <section className="detail-info"><p className="eyebrow muted">{p.category} / GURNOOR essentials</p><h1 className="serif detail-title">{p.name}</h1><h2 className="detail-price">₹{p.price.toLocaleString("en-IN")}</h2><p className="muted detail-description">{p.description}</p><ProductActions slug={p.slug} sizes={p.sizes} stock={p.stock}/><p className="muted sku-note">SKU {p.sku} · Barcode {p.barcode}</p></section>
  </main><Footer/></>;
}
