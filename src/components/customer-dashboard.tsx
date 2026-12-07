"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

type Order = {
  id: string; order_number: string; status: string; payment_status: string;
  amount_paise: number; created_at: string; tracking_code: string | null;
  items: { name: string; size: string; quantity: number }[];
};

export function CustomerDashboard() {
  const { data: session, isPending } = authClient.useSession();
  const [orders,setOrders] = useState<Order[]>([]);
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState("");

  useEffect(() => {
    if (!session) return;
    setLoading(true);
    fetch("/api/customer/orders").then(async r => {
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Could not load orders.");
      setOrders(data.orders || []);
    }).catch(e => setError(e.message)).finally(() => setLoading(false));
  },[session]);

  if (isPending) return <p className="muted">Loading your account…</p>;
  if (!session) return <section className="account-welcome"><h1 className="serif">Your GURNOOR space.</h1><p className="muted">Sign in to see your orders and manage your account.</p><div className="account-actions"><Link className="btn" href="/sign-in">Sign in</Link><Link className="text-link" href="/sign-up">Create account ↗</Link></div></section>;

  return <section className="account-dashboard">
    <div className="account-heading"><div><p className="eyebrow">Your account</p><h1 className="serif">Hello, {session.user.name}.</h1><p className="muted">{session.user.email}</p></div><button className="text-button" onClick={() => authClient.signOut().then(() => location.reload())}>Sign out</button></div>
    <div className="account-stats"><div className="card"><span className="eyebrow muted">Orders</span><strong>{orders.length}</strong></div><div className="card"><span className="eyebrow muted">Active deliveries</span><strong>{orders.filter(o => !["DELIVERED","CANCELLED"].includes(o.status)).length}</strong></div></div>
    <h2 className="serif account-section-title">Order history</h2>
    {loading ? <p className="muted">Loading orders…</p> : error ? <p className="auth-error">{error}</p> : !orders.length ? <div className="card"><p>You have not placed an order yet.</p><Link className="text-link" href="/shop">Explore the collection ↗</Link></div> : <div className="order-list">{orders.map(order=><article className="card customer-order" key={order.id}><div><p className="eyebrow muted">{order.order_number} · {new Date(order.created_at).toLocaleDateString("en-IN")}</p><h3>{order.items.map(i=>`${i.name} · ${i.size} × ${i.quantity}`).join(", ")}</h3><p className="muted">{order.status.replaceAll("_"," ")} · Payment {order.payment_status.toLowerCase()}</p>{order.tracking_code && <p className="muted">Tracking: {order.tracking_code}</p>}</div><strong>₹{(Number(order.amount_paise)/100).toLocaleString("en-IN")}</strong></article>)}</div>}
  </section>;
}
