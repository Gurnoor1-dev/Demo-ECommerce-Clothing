import { getSessionCookie } from "better-auth/cookies";
import { NextRequest, NextResponse } from "next/server";

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (pathname === "/admin/login" || pathname.startsWith("/admin/login/")) {
    return NextResponse.next();
  }

  if (!getSessionCookie(request)) {
    const url = new URL("/admin/login", request.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  // Cookie presence is only a fast gate. The admin page and every admin API
  // verify the actual Better Auth session and role on the Node.js server.
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};