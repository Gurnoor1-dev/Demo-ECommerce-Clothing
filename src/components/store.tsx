"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X, ShoppingBag, UserRound, ArrowUpRight } from "lucide-react";
import type { CatalogProduct } from "@/lib/catalog";
import { useCart } from "@/components/cart-provider";

const navItems = ["Men", "Women", "Teens", "Kids", "Shoes"];

export function Header() {
  const [open, setOpen] = useState(false);
  const { count } = useCart();
  return <>
    <header className="site-header">
      <div className="container header-inner">
        <button className="icon-button menu-trigger" aria-label={open ? "Close navigation" : "Open navigation"} aria-expanded={open} onClick={() => setOpen(v => !v)}>{open ? <X size={20}/> : <Menu size={20}/>}</button>
        <nav className="nav-cats desktop-nav">{navItems.map(c => <Link className="nav-link" key={c} href={"/shop/" + c.toLowerCase()}>{c}</Link>)}</nav>
        <Link className="serif brand-mark" href="/">GURNOOR</Link>
        <div className="header-actions">
          <Link href="/account" className="icon-button account-link" aria-label="Account"><UserRound size={19}/></Link>
          <Link href="/cart" className="bag-link" aria-label={`Shopping bag, ${count} items`}><ShoppingBag size={19}/><span className="bag-label">Bag</span><span className="bag-count">{count}</span></Link>
        </div>
      </div>
    </header>
    <div className={open ? "mobile-scrim visible" : "mobile-scrim"} onClick={() => setOpen(false)} aria-hidden="true"/>
    <aside className={open ? "mobile-sidebar open" : "mobile-sidebar"} aria-hidden={!open}>
      <div className="sidebar-top"><span className="eyebrow">Explore GURNOOR</span><button className="icon-button" aria-label="Close navigation" onClick={() => setOpen(false)}><X size={20}/></button></div>
      <nav className="sidebar-nav">{navItems.map((c, i) => <Link key={c} href={"/shop/" + c.toLowerCase()} onClick={() => setOpen(false)}><span>0{i+1}</span>{c}<ArrowUpRight size={17}/></Link>)}</nav>
      <div className="sidebar-bottom"><Link href="/about" onClick={() => setOpen(false)}>Our story</Link><Link href="/contact" onClick={() => setOpen(false)}>Contact</Link><Link href="/account" onClick={() => setOpen(false)}>My account</Link></div>
    </aside>
  </>;
}

export function Catalog({items=[]}:{items?:CatalogProduct[]}) {
  const { add } = useCart();
  return <div className="grid">{items.map(p=><article className="product" key={p.slug}>
    <Link href={"/product/"+p.slug} className="product-image-link"><div className="photo"><img src={p.image} alt={p.name}/>{p.stock===0&&<span className="sold-out">SOLD OUT</span>}</div></Link>
    <div className="product-meta"><div><Link href={"/product/"+p.slug} className="product-name">{p.name}</Link><p className="muted product-category">{p.category}</p></div><span className="product-price">₹{p.price.toLocaleString("en-IN")}</span></div>
    <button type="button" className="quick-add" disabled={!p.stock} onClick={() => add(p.slug, p.variants?.find(v=>v.stock>0)?.size || p.sizes[0])}><ShoppingBag size={14}/>{p.stock ? "Quick add" : "Sold out"}</button>
  </article>)}</div>;
}

export function Footer() { return <footer className="footer"><div className="container"><b className="serif footer-brand">GURNOOR</b><p>Considered pieces. Everyday expression.</p><div className="footer-links"><Link href="/about">Our story</Link><Link href="/contact">Contact</Link><Link href="/account">My account</Link></div><p className="footer-copy">© GURNOOR · Demo fashion storefront</p></div></footer>; }
