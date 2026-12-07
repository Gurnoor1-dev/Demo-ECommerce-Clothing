"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type CartLine = { slug: string; size: string; quantity: number };
type CartContextValue = {
  items: CartLine[];
  ready: boolean;
  count: number;
  add: (slug: string, size: string, quantity?: number) => void;
  setQuantity: (slug: string, size: string, quantity: number) => void;
  remove: (slug: string, size: string) => void;
  clear: () => void;
};
const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "gurnoor-shopping-bag-v1";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(parsed.filter((x): x is CartLine =>
            x && typeof x.slug === "string" && typeof x.size === "string" &&
            Number.isInteger(x.quantity) && x.quantity > 0
          ));
        }
      }
    } catch { /* Ignore malformed local cart data. */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, ready]);

  const add = useCallback((slug: string, size: string, quantity = 1) => {
    setItems(current => {
      const found = current.find(x => x.slug === slug && x.size === size);
      return found
        ? current.map(x => x.slug === slug && x.size === size ? { ...x, quantity: x.quantity + quantity } : x)
        : [...current, { slug, size, quantity }];
    });
  }, []);
  const setQuantity = useCallback((slug: string, size: string, quantity: number) => {
    setItems(current => quantity <= 0
      ? current.filter(x => !(x.slug === slug && x.size === size))
      : current.map(x => x.slug === slug && x.size === size ? { ...x, quantity } : x));
  }, []);
  const remove = useCallback((slug: string, size: string) => {
    setItems(current => current.filter(x => !(x.slug === slug && x.size === size)));
  }, []);
  const clear = useCallback(() => setItems([]), []);
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const value = useMemo(() => ({ items, ready, count, add, setQuantity, remove, clear }), [items, ready, count, add, setQuantity, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside CartProvider");
  return value;
}
