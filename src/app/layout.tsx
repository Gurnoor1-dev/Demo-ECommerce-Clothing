import "./globals.css";
import { CartProvider } from "@/components/cart-provider";

export const metadata = {
  title: "GURNOOR — Wear Your Way",
  description: "A considered wardrobe for every version of you.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><CartProvider>{children}</CartProvider></body></html>;
}
