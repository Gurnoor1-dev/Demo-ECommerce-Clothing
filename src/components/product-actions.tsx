"use client";

import { useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/cart-provider";

export default function ProductActions({ slug, sizes, stock, variants }: {
  slug: string; sizes: string[]; stock: number; variants?: {size:string;stock:number}[];
}) {
  const availableSizes = variants?.filter(v=>v.stock>0).map(v=>v.size) ?? sizes;
  const [size, setSize] = useState(availableSizes[0] ?? sizes[0] ?? "");
  const [added, setAdded] = useState(false);
  const { add } = useCart();
  const selectedStock = variants?.find(v=>v.size===size)?.stock ?? stock;
  const unavailable = selectedStock < 1;
  function addToBag() {
    if (unavailable || !size) return;
    add(slug, size);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1800);
  }
  return <div>
    <p className="eyebrow">Choose your size</p>
    <div className="size-picker">{sizes.map(option => {
      const optionStock=variants?.find(v=>v.size===option)?.stock ?? stock;
      return <button type="button" key={option} disabled={optionStock<1} className={size === option ? "size-option selected" : "size-option"} onClick={() => setSize(option)} aria-pressed={size === option}>{option}</button>;
    })}</div>
    <p className="muted stock-note">{unavailable ? "This size is sold out" : selectedStock <= 3 ? `Only ${selectedStock} left in this size` : "In stock · Ready to ship"}</p>
    <button type="button" className="btn add-button" disabled={unavailable} onClick={addToBag}>
      {added ? <><Check size={16}/> Added to bag</> : <><ShoppingBag size={16}/> Add to bag</>}
    </button>
  </div>;
}
