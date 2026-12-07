import { NextResponse } from "next/server";

// Legacy password-cookie authentication has been retired.
// Use the Better Auth email/password flow at /admin/login.
export function POST() {
  return NextResponse.json(
    { error: "Legacy admin login is disabled. Sign in with Better Auth." },
    { status: 410 },
  );
}