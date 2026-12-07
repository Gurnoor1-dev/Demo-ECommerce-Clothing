import { NextRequest, NextResponse } from "next/server";

async function isValidAdminCookie(value: string, secret: string): Promise<boolean> {
  const [role, signature, ...extra] = value.split(".");
  if (role !== "admin" || !signature || extra.length > 0 || !/^[a-f0-9]{64}$/i.test(signature)) {
    return false;
  }

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );

  const signatureBytes = new Uint8Array(
    signature.match(/.{2}/g)!.map((byte) => Number.parseInt(byte, 16)),
  );

  return crypto.subtle.verify(
    "HMAC",
    key,
    signatureBytes,
    new TextEncoder().encode(role),
  );
}

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;

  if (path.startsWith("/admin") && !path.startsWith("/admin/login")) {
    const cookie = req.cookies.get("gurnoor_admin")?.value ?? "";
    const secret = process.env.ADMIN_SESSION_SECRET;

    if (!secret || !cookie || !(await isValidAdminCookie(cookie, secret))) {
      return NextResponse.redirect(new URL("/admin/login", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
