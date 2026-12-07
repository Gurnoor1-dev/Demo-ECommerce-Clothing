"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import JsBarcode from "jsbarcode";
import { authClient } from "@/lib/auth-client";

type Overview = { orders:{total:number;paid:number;active:number}; products:{total:number}; customers:{total:number}; inventory:{units:number;out_of_stock:number} };
type Product = { id:string;name:string;sku:string;barcode:string;category:string;price:number;variants:{id:string;size:string;stock:number}[] };
type Inventory = { variant_id:string;name:string;sku:string;barcode:string;size:string;stock:number };
type Customer = {id:string;name:string;email:string;joined_at:string;order_count:number;lifetime_paid_paise:number;last_order_at:string|null};
type Order = { id:string;order_number:string;status:string;payment_status:string;amount_paise:number;customer_name:string;customer_email:string;items:{name:string;sku:string;size:string;quantity:number}[];tracking_code:string|null };
type BarcodeProduct = {name:string;sku:string;barcode:string;size:string;stock:number};

const tabs=["Overview","Products","Inventory","Orders","Customers","Barcode"] as const;
type Tab=(typeof tabs)[number];

export function AdminConsole({adminName}:{adminName:string}) {
  const [tab,setTab]=useState<Tab>("Overview");
  const [overview,setOverview]=useState<Overview|null>(null);
  const [products,setProducts]=useState<Product[]>([]);
  const [inventory,setInventory]=useState<Inventory[]>([]);
  const [orders,setOrders]=useState<Order[]>([]);
  const [customers,setCustomers]=useState<Customer[]>([]);
  const [barcode,setBarcode]=useState("");
  const [barcodeResult,setBarcodeResult]=useState<Inventory[]|null>(null);
  const [barcodeProduct,setBarcodeProduct]=useState<BarcodeProduct|null>(null);
  const [scanner,setScanner]=useState(false);
  const videoRef=useRef<HTMLVideoElement>(null);
  const barcodeSvgRef=useRef<SVGSVGElement>(null);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [stockChange,setStockChange]=useState("1");
  const [reason,setReason]=useState("Stock count adjustment");
  const [selectedVariant,setSelectedVariant]=useState("");
  const [selectedOrder,setSelectedOrder]=useState("");
  const [orderStatus,setOrderStatus]=useState("PROCESSING");
  const [tracking,setTracking]=useState("");
  const [newProduct,setNewProduct]=useState({slug:"",name:"",category:"Men",description:"",image:"",price:"",sku:"",barcode:"",sizes:"S,M,L",stock:"0"});

  const load=useCallback(async()=>{
    setBusy(true);setMessage("");
    try{
      const [o,p,i,r,c]=await Promise.all([
        fetch("/api/admin/overview").then(x=>x.json()),
        fetch("/api/admin/products").then(x=>x.json()),
        fetch("/api/admin/inventory").then(x=>x.json()),
        fetch("/api/admin/orders").then(x=>x.json()),
        fetch("/api/admin/customers").then(x=>x.json()),
      ]);
      if(o.error||p.error||i.error||r.error||c.error) throw new Error(o.error||p.error||i.error||r.error||c.error);
      setOverview(o);setProducts(p.products||[]);setInventory(i.inventory||[]);setOrders(r.orders||[]);setCustomers(c.customers||[]);
      if(!selectedOrder&&r.orders?.[0]){setSelectedOrder(r.orders[0].id);setOrderStatus(r.orders[0].status);setTracking(r.orders[0].tracking_code||"");}
    }catch(e){setMessage(e instanceof Error?e.message:"Unable to load admin data.");}
    finally{setBusy(false);}
  },[selectedOrder]);

  useEffect(()=>{void load();},[load]);

  useEffect(()=>{
    if(!barcodeProduct||!barcodeSvgRef.current)return;
    JsBarcode(barcodeSvgRef.current,barcodeProduct.barcode,{format:"CODE128",displayValue:true,fontSize:12,margin:8,width:1.5,height:48});
  },[barcodeProduct]);

  useEffect(()=>{
    if(!scanner||!videoRef.current)return;
    let cancelled=false;
    let controls:{stop:()=>void}|undefined;
    const reader=new BrowserMultiFormatReader();
    reader.decodeFromVideoDevice(undefined,videoRef.current,(result)=>{
      if(result&&!cancelled){
        setBarcode(result.getText());
        setScanner(false);
        controls?.stop();
      }
    }).then(value=>{if(cancelled)value.stop();else controls=value;})
      .catch(()=>{if(!cancelled)setMessage("Camera could not start. Check browser camera permission and try again.");});
    return ()=>{cancelled=true;controls?.stop();};
  },[scanner]);

  async function lookupBarcode(){
    setMessage("");setBarcodeResult(null);setBarcodeProduct(null);
    const r=await fetch("/api/admin/barcode?code="+encodeURIComponent(barcode));
    const d=await r.json();
    if(!r.ok){setMessage(d.error||"Barcode lookup failed.");return;}
    setBarcodeResult(d.variants);
    if(d.variants?.[0])setBarcodeProduct(d.variants[0]);
  }

  async function adjustStock(){
    if(!selectedVariant)return;
    const r=await fetch("/api/admin/inventory",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({variantId:selectedVariant,change:Number(stockChange),reason})});
    const d=await r.json();setMessage(r.ok?"Inventory updated.":d.error||"Update failed.");
    if(r.ok)await load();
  }

  async function updateOrder(){
    if(!selectedOrder)return;
    const r=await fetch("/api/admin/orders",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({orderId:selectedOrder,status:orderStatus,trackingCode:tracking})});
    const d=await r.json();setMessage(r.ok?"Order updated.":d.error||"Update failed.");
    if(r.ok)await load();
  }

  const activeOrder=orders.find(o=>o.id===selectedOrder);

  async function createProduct(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();setMessage("");
    const variants=newProduct.sizes.split(",").map(size=>({size:size.trim(),stock:Number(newProduct.stock)})).filter(v=>v.size);
    const payload={...newProduct,price:Number(newProduct.price),variants};
    const r=await fetch("/api/admin/products",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
    const d=await r.json();setMessage(r.ok?"Product created.":d.error||"Could not create product.");
    if(r.ok){setNewProduct({slug:"",name:"",category:"Men",description:"",image:"",price:"",sku:"",barcode:"",sizes:"S,M,L",stock:"0"});await load();}
  }

  return <main className="admin-shell">
    <header className="admin-top"><div><p className="eyebrow">GURNOOR / OPERATIONS</p><strong className="serif">Order Studio</strong></div><div className="admin-top-actions"><span className="muted">Signed in as {adminName}</span><button className="text-button" onClick={()=>authClient.signOut().then(()=>location.href="/admin/login")}>Sign out</button></div></header>
    <div className="admin-container"><div className="admin-intro"><div><p className="eyebrow muted">Store management</p><h1 className="serif">Control room.</h1></div><button className="btn btn-small" onClick={()=>void load()} disabled={busy}>{busy?"Refreshing…":"Refresh data"}</button></div>
      <nav className="admin-tabs">{tabs.map(t=><button key={t} className={tab===t?"active":""} onClick={()=>setTab(t)}>{t}</button>)}</nav>
      {message&&<p className="admin-message" role="status">{message}</p>}
      {tab==="Overview"&&<><div className="admin-metrics">{[
        ["Orders",overview?.orders.total??"—"],["Paid orders",overview?.orders.paid??"—"],["In progress",overview?.orders.active??"—"],["Products",overview?.products.total??"—"],["Customers",overview?.customers.total??"—"],["Units in stock",overview?.inventory.units??"—"],["Out of stock sizes",overview?.inventory.out_of_stock??"—"],
      ].map(([label,value])=><div className="card" key={label}><span className="eyebrow muted">{label}</span><strong>{value}</strong></div>)}</div><section className="card admin-panel"><h2 className="serif">Recent orders</h2>{orders.slice(0,6).map(o=><div className="admin-list-row" key={o.id}><div><b>{o.order_number}</b><p className="muted">{o.customer_name} · {o.payment_status}</p></div><span className="status">{o.status}</span><b>₹{(Number(o.amount_paise)/100).toLocaleString("en-IN")}</b></div>)}</section></>}
      {tab==="Products"&&<div className="admin-columns"><section className="card admin-panel"><h2 className="serif">Product catalogue</h2>{products.map(p=><div className="admin-list-row" key={p.id}><div><b>{p.name}</b><p className="muted">{p.sku} · {p.category} · ₹{Number(p.price).toLocaleString("en-IN")}</p></div><span className="status">{p.variants.reduce((n,v)=>n+v.stock,0)} units</span></div>)}</section><form className="card admin-panel admin-form" onSubmit={createProduct}><h2 className="serif">Add a product</h2><input className="field" placeholder="Product name" value={newProduct.name} onChange={e=>setNewProduct({...newProduct,name:e.target.value,slug:e.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")})} required/><input className="field" placeholder="SKU" value={newProduct.sku} onChange={e=>setNewProduct({...newProduct,sku:e.target.value})} required/><input className="field" placeholder="Barcode" value={newProduct.barcode} onChange={e=>setNewProduct({...newProduct,barcode:e.target.value})} required/><input className="field" placeholder="Price (INR)" type="number" min="0" step="0.01" value={newProduct.price} onChange={e=>setNewProduct({...newProduct,price:e.target.value})} required/><select className="field" value={newProduct.category} onChange={e=>setNewProduct({...newProduct,category:e.target.value})}>{["Men","Women","Teens","Kids","Shoes","Accessories"].map(c=><option key={c}>{c}</option>)}</select><input className="field" placeholder="Image URL" value={newProduct.image} onChange={e=>setNewProduct({...newProduct,image:e.target.value})}/><textarea className="field" placeholder="Description" value={newProduct.description} onChange={e=>setNewProduct({...newProduct,description:e.target.value})}/><input className="field" placeholder="Sizes, comma separated" value={newProduct.sizes} onChange={e=>setNewProduct({...newProduct,sizes:e.target.value})}/><input className="field" type="number" min="0" placeholder="Opening stock per size" value={newProduct.stock} onChange={e=>setNewProduct({...newProduct,stock:e.target.value})}/><button className="btn" type="submit">Create product</button></form></div>}
      {tab==="Inventory"&&<div className="card admin-panel"><h2 className="serif">Size-level stock</h2><div className="inventory-adjust"><select className="field" value={selectedVariant} onChange={e=>setSelectedVariant(e.target.value)}><option value="">Choose a product size</option>{inventory.map(v=><option key={v.variant_id} value={v.variant_id}>{v.name} · {v.size} · {v.stock} in stock</option>)}</select><input className="field" type="number" value={stockChange} onChange={e=>setStockChange(e.target.value)} placeholder="Change (+/-)"/><input className="field" value={reason} onChange={e=>setReason(e.target.value)} placeholder="Reason"/><button className="btn" onClick={()=>void adjustStock()}>Adjust stock</button></div>{inventory.map(v=><div className="admin-list-row" key={v.variant_id}><div><b>{v.name} · {v.size}</b><p className="muted">{v.sku} · {v.barcode}</p></div><strong>{v.stock}</strong></div>)}</div>}
      {tab==="Orders"&&<div className="admin-columns"><section className="card admin-panel"><h2 className="serif">All orders</h2>{orders.map(o=><button className="admin-order-select" key={o.id} onClick={()=>{setSelectedOrder(o.id);setOrderStatus(o.status);setTracking(o.tracking_code||"");}}><b>{o.order_number}</b><span className="status">{o.status}</span><small>{o.customer_name} · {o.payment_status}</small></button>)}</section><section className="card admin-panel"><h2 className="serif">Order workspace</h2>{activeOrder?<><p className="eyebrow muted">{activeOrder.order_number}</p><h3>{activeOrder.customer_name}</h3><p className="muted">{activeOrder.customer_email}</p><p>₹{(Number(activeOrder.amount_paise)/100).toLocaleString("en-IN")} · {activeOrder.payment_status}</p><p className="muted">{activeOrder.items.map(i=>i.name+" · "+i.size+" × "+i.quantity).join(", ")}</p><label>Status<select className="field" value={orderStatus} onChange={e=>setOrderStatus(e.target.value)}>{["PLACED","CONFIRMED","PROCESSING","PACKED","SHIPPED","OUT_FOR_DELIVERY","DELIVERED","CANCELLED"].map(s=><option key={s}>{s}</option>)}</select></label><label>Tracking code<input className="field" value={tracking} onChange={e=>setTracking(e.target.value)} placeholder="Courier tracking number"/></label><button className="btn" onClick={()=>void updateOrder()}>Save order update</button></>:<p className="muted">Select an order.</p>}</section></div>}
      {tab==="Customers"&&<section className="card admin-panel"><h2 className="serif">Customer directory</h2>{customers.map(customer=><div className="admin-list-row" key={customer.id}><div><b>{customer.name}</b><p className="muted">{customer.email} · Joined {new Date(customer.joined_at).toLocaleDateString("en-IN")}</p></div><span className="status">{customer.order_count} orders</span><strong>₹{(Number(customer.lifetime_paid_paise)/100).toLocaleString("en-IN")}</strong></div>)}</section>}
      {tab==="Barcode"&&<section className="card admin-panel barcode-panel"><p className="eyebrow">Product identification</p><h2 className="serif">Barcode desk.</h2><p className="muted">Scan with your device camera or enter a barcode / SKU manually.</p><div className="barcode-search"><input className="field" value={barcode} onChange={e=>setBarcode(e.target.value)} onKeyDown={e=>e.key==="Enter"&&void lookupBarcode()} placeholder="Scan or enter barcode / SKU"/><button className="btn" onClick={()=>void lookupBarcode()}>Look up</button><button className="btn" type="button" onClick={()=>setScanner(v=>!v)}>{scanner?"Stop camera":"Use camera"}</button></div>{scanner&&<video ref={videoRef} className="barcode-video" autoPlay muted playsInline/>}{barcodeResult&&barcodeResult.map(v=><div className="admin-list-row" key={v.variant_id}><div><b>{v.name} · {v.size}</b><p className="muted">{v.sku} · {v.barcode}</p></div><strong>{v.stock} in stock</strong></div>)}{barcodeProduct&&<div className="barcode-label"><p className="eyebrow">GURNOOR / PRODUCT LABEL</p><b>{barcodeProduct.name} · {barcodeProduct.size}</b><svg ref={barcodeSvgRef}/><p>{barcodeProduct.sku} · {barcodeProduct.barcode}</p><button className="btn" onClick={()=>window.print()}>Print barcode label</button></div>}</section>}
    </div>
  </main>;
}
