"use client";

import { useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/cart-provider";

export default function ProductActions({ slug, sizes, stock }: { slug: string; sizes: string[]; stock: number }) {
  const [size, setSize] = useState(sizes[0] ?? "");
  const [added, setAdded] = useState(false);
  const { add } = useCart();
  const unavailable = stock < 1;
  function addToBag() {
    if (unavailable || !size) return;
    add(slug, size);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1800);
  }
  return <div>
    <p className="eyebrow">Choose your size</p>
    <div className="size-picker">{sizes.map(option =>
      <button type="button" key={option} className={size === option ? "size-option selected" : "size-option"} onClick={() => setSize(option)} aria-pressed={size === option}>{option}</button>
    )}</div>
    <p className="muted stock-note">{unavailable ? "Currently sold out" : stock <= 5 ? `Only ${stock} left` : "In stock · Ready to ship"}</p>
    <button type="button" className="btn add-button" disabled={unavailable} onClick={addToBag}>
      {added ? <><Check size={16}/> Added to bag</> : <><ShoppingBag size={16}/> Add to bag</>}
    </button>
  </div>;
}
