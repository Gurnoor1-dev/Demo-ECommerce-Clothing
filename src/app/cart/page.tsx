"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Header, Footer } from "@/components/store";
import { useCart } from "@/components/cart-provider";
import { products } from "@/lib/catalog";

export default function Cart() {
  const { items, ready, setQuantity, remove } = useCart();
  const lines = useMemo(() => items.map(line => ({ ...line, product: products.find(p => p.slug === line.slug) })).filter(line => line.product), [items]);
  const subtotal = lines.reduce((sum, line) => sum + line.product!.price * line.quantity, 0);

  return <><Header/><main className="container cart-page">
    <p className="eyebrow muted">Your selection</p>
    <h1 className="serif page-heading">Shopping bag<span className="heading-dot">.</span></h1>
    {!ready ? <p className="muted">Loading your bag…</p> : !lines.length ? <section className="empty-cart">
      <ShoppingBag size={30} strokeWidth={1.3}/><h2 className="serif">Your bag is taking a breather.</h2>
      <p className="muted">Find something that feels like you.</p><Link className="btn" href="/shop">Explore the collection</Link>
    </section> : <div className="cart-layout">
      <section className="cart-lines">{lines.map(({product, size, quantity}) => <article className="cart-line" key={product!.slug + size}>
        <Link href={"/product/" + product!.slug} className="cart-thumb"><img src={product!.image} alt={product!.name}/></Link>
        <div className="cart-line-info"><p className="eyebrow muted">{product!.category} · Size {size}</p><Link href={"/product/" + product!.slug} className="cart-product-name">{product!.name}</Link><p className="cart-price">₹{product!.price.toLocaleString("en-IN")}</p>
          <div className="quantity-control"><button aria-label="Decrease quantity" onClick={() => setQuantity(product!.slug, size, quantity - 1)}><Minus size={13}/></button><span>{quantity}</span><button aria-label="Increase quantity" onClick={() => setQuantity(product!.slug, size, quantity + 1)} disabled={quantity >= product!.stock}><Plus size={13}/></button></div>
        </div>
        <button className="remove-line" aria-label={"Remove " + product!.name} onClick={() => remove(product!.slug, size)}><Trash2 size={16}/></button>
      </article>)}</section>
      <aside className="cart-summary"><p className="eyebrow muted">Order summary</p><div className="summary-row"><span>Subtotal</span><strong>₹{subtotal.toLocaleString("en-IN")}</strong></div><div className="summary-row muted"><span>Shipping</span><span>Calculated at checkout</span></div><div className="summary-total"><span>Estimated total</span><strong>₹{subtotal.toLocaleString("en-IN")}</strong></div><button className="btn checkout-button" disabled>Checkout coming next</button><p className="muted summary-note">Your bag is saved on this device. Sign in and checkout will be connected to your account in the next backend phase.</p><Link href="/shop" className="continue-link">Continue shopping ↗</Link></aside>
    </div>}
  </main><Footer/></>;
}
