"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Header, Footer } from "@/components/store";
import { useCart } from "@/components/cart-provider";
import { products, type CatalogProduct } from "@/lib/catalog";

declare global {
  interface Window {
    Razorpay?: new (options: {
      key: string; amount: number; currency: string; name: string; description: string;
      order_id: string; handler: (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => void;
      modal?: { ondismiss?: () => void }; theme?: { color: string };
    }) => { open: () => void };
  }
}

export default function Cart() {
  const { items, ready, setQuantity, remove, clear } = useCart();
  const [catalog,setCatalog]=useState<CatalogProduct[]>(products);
  useEffect(()=>{
    fetch("/api/products").then(async r=>r.ok?r.json():null).then(data=>{
      if(data?.products)setCatalog(data.products.map((p:CatalogProduct & {variants:{size:string;stock:number}[];price:number|string;stock:number|string})=>({...p,price:Number(p.price),stock:Number(p.stock),sizes:p.variants.map(v=>v.size)})));
    }).catch(()=>undefined);
  },[]);
  const [address,setAddress]=useState({name:"",phone:"",line1:"",line2:"",city:"",state:"",postalCode:""});
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const lines = useMemo(() => items.map(line => ({ ...line, product: catalog.find(p => p.slug === line.slug) })).filter(line => line.product), [items,catalog]);
  const subtotal = lines.reduce((sum, line) => sum + line.product!.price * line.quantity, 0);

  async function checkout() {
    setMessage("");
    if(!address.name||!address.phone||!address.line1||!address.city||!address.state||!address.postalCode){setMessage("Complete your delivery address first.");return;}
    if(!window.Razorpay){setMessage("Payment window is still loading. Please try again.");return;}
    setBusy(true);
    try{
      const response=await fetch("/api/checkout",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({items:items.map(({slug,size,quantity})=>({slug,size,quantity})),address})});
      const data=await response.json();
      if(response.status===401){location.href="/sign-in?callbackURL=/cart";return;}
      if(!response.ok)throw new Error(data.error||"Unable to start checkout.");
      const payment=new window.Razorpay({
        key:data.keyId,amount:data.amount,currency:data.currency,name:"GURNOOR",
        description:"Order "+data.orderNumber,order_id:data.razorpayOrderId,theme:{color:"#171714"},
        handler:async(result)=>{
          const verified=await fetch("/api/checkout/verify",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({internalOrderId:data.orderId,...result})});
          const outcome=await verified.json();
          if(!verified.ok)throw new Error(outcome.error||"Payment verification failed.");
          clear();setMessage("Payment confirmed. Your order "+data.orderNumber+" is in your account.");
        },
        modal:{ondismiss:()=>setMessage("Payment was not completed. If money was debited, contact support with your order reference "+data.orderNumber+".")}
      });
      payment.open();
    }catch(error){setMessage(error instanceof Error?error.message:"Checkout failed.");}
    finally{setBusy(false);}
  }

  return <><Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload"/><Header/><main className="container cart-page">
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
      <aside className="cart-summary"><p className="eyebrow muted">Delivery details</p><div className="checkout-address">
        <input className="field" placeholder="Full name" autoComplete="name" value={address.name} onChange={e=>setAddress({...address,name:e.target.value})}/>
        <input className="field" placeholder="Phone number" autoComplete="tel" value={address.phone} onChange={e=>setAddress({...address,phone:e.target.value})}/>
        <input className="field" placeholder="Address line 1" autoComplete="address-line1" value={address.line1} onChange={e=>setAddress({...address,line1:e.target.value})}/>
        <input className="field" placeholder="Address line 2 (optional)" autoComplete="address-line2" value={address.line2} onChange={e=>setAddress({...address,line2:e.target.value})}/>
        <div className="address-row"><input className="field" placeholder="City" autoComplete="address-level2" value={address.city} onChange={e=>setAddress({...address,city:e.target.value})}/><input className="field" placeholder="State" autoComplete="address-level1" value={address.state} onChange={e=>setAddress({...address,state:e.target.value})}/></div>
        <input className="field" placeholder="PIN code" autoComplete="postal-code" value={address.postalCode} onChange={e=>setAddress({...address,postalCode:e.target.value})}/>
      </div><div className="summary-row"><span>Subtotal</span><strong>₹{subtotal.toLocaleString("en-IN")}</strong></div><div className="summary-row muted"><span>Shipping</span><span>Calculated at checkout</span></div><div className="summary-total"><span>Estimated total</span><strong>₹{subtotal.toLocaleString("en-IN")}</strong></div><button className="btn checkout-button" onClick={()=>void checkout()} disabled={busy}>{busy?"Preparing checkout…":"Pay securely with Razorpay"}</button>{message&&<p className="checkout-message" role="status">{message}</p>}<p className="muted summary-note">Your bag is saved on this device. Sign in is required. Stock is reserved during checkout and payment is verified on the server.</p><Link href="/shop" className="continue-link">Continue shopping ↗</Link></aside>
    </div>}
  </main><Footer/></>;
}
