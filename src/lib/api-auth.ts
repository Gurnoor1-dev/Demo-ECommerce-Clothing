import { auth } from "@/lib/auth";

export async function getApiSession(request: Request) {
  return auth.api.getSession({ headers: request.headers });
}

export async function requireApiUser(request: Request) {
  const session = await getApiSession(request);
  if (!session) return { session: null, response: Response.json({ error: "Authentication required." }, { status: 401 }) };
  return { session, response: null };
}

export async function requireApiAdmin(request: Request) {
  const result = await requireApiUser(request);
  if (result.response) return result;
  if (result.session?.user.role !== "admin") {
    return { session: null, response: Response.json({ error: "Administrator access required." }, { status: 403 }) };
  }
  return result;
}

export function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const allowed = new Set([
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.BETTER_AUTH_URL,
    "http://localhost:3000",
    "https://demo-ecommerce-clothing.vercel.app",
  ].filter(Boolean));
  if (allowed.has(origin)) return true;
  try {
    const parsed = new URL(origin);
    return parsed.protocol === "https:" && parsed.hostname.startsWith("demo-ecommerce-clothing-") && parsed.hostname.endsWith(".vercel.app");
  } catch { return false; }
}
