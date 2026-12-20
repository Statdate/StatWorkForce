import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { decrypt } from "@/lib/session";

/**
 * Optimistic, cookie-only auth/role gate (Next.js 16 renamed `middleware` to
 * `proxy` — see AGENTS.md). This is NOT the source of truth for
 * authorization: every Server Component/Action/Route Handler re-verifies via
 * the DAL (src/lib/dal.ts) against the database. This just gives fast
 * redirects and keeps a worker from ever rendering an admin/manager shell.
 */
const ROLE_PREFIXES: Record<string, string> = {
  "/admin": "ADMIN",
  "/manager": "MANAGER",
  "/worker": "WORKER",
};

const STAFFING_PATHS = new Set(["/stat-email-logo.png", "/", "/jobs", "/travel-nursing", "/per-diem", "/nurses", "/hospitals", "/about", "/contact", "/contact/thanks", "/privacy"]);

const PUBLIC_PATHS = ["/hospital-intake", "/login", "/activate", "/unsubscribe", "/unauthorized", "/owner/setup", "/owner/login", "/owner/reset"];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // API routes (used by the mobile app via Bearer tokens, not the session
  // cookie) do their own auth check per the Next.js data-security guidance —
  // a redirect response makes no sense for a JSON API anyway.
  if (STAFFING_PATHS.has(pathname) || pathname.startsWith("/api") || PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
    return NextResponse.next();
  }

  const cookie = request.cookies.get("swf_session")?.value;
  const session = await decrypt(cookie);

  if (!session?.userId) {
    const edit = request.nextUrl.searchParams.get("edit");
    if (pathname === "/admin" && edit && /^[a-z0-9]{12,40}$/.test(edit)) {
      return NextResponse.redirect(new URL("/owner/login?edit=" + edit, request.url));
    }
    if(pathname==="/admin" && request.nextUrl.searchParams.get("view")==="offers")return NextResponse.redirect(new URL("/owner/login", request.url));
    if(pathname==="/worker/skills")return NextResponse.redirect(new URL("/login/staff?view=skills",request.url));
    if (pathname === "/worker/credentials") return NextResponse.redirect(new URL("/login/staff?view=credentials",request.url));
    if (pathname === "/admin/staff" && request.nextUrl.searchParams.get("tab")==="due") return NextResponse.redirect(new URL("/owner/login?view=credentials",request.url));
    const job = request.nextUrl.searchParams.get("job");
    if (pathname === "/worker" && job && /^[a-z0-9]{12,40}$/.test(job)) {
      return NextResponse.redirect(new URL("/login/staff?job=" + job, request.url));
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const matchedPrefix = Object.keys(ROLE_PREFIXES).find((prefix) =>
    pathname.startsWith(prefix)
  );

  if (matchedPrefix && ROLE_PREFIXES[matchedPrefix] !== session.accountType) {
    return NextResponse.redirect(new URL("/unauthorized", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
