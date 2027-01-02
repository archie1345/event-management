import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose/jwt/verify";

const SESSION_COOKIE_NAME = "tkd_session";

const ADMIN_ONLY_PREFIXES = [
  "/admin/users",
  "/admin/logs",
  "/admin/setup",
  "/admin/classes",
  "/admin/weigh-in/schedule",
  "/admin/templates",
];

function getSecretKey(): Uint8Array | null {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return null;
  return new TextEncoder().encode(secret);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const secret = getSecretKey();

  if (!token || !secret) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    const { payload } = await jwtVerify(token, secret);
    const role = String(payload.role ?? "");

    if (!["ADMIN", "PANITIA", "KONTINGEN"].includes(role)) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    if (pathname.startsWith("/dashboard")) {
      if (role !== "KONTINGEN") {
        return NextResponse.redirect(new URL("/admin", request.url));
      }
      return NextResponse.next();
    }

    if (pathname.startsWith("/admin")) {
      // KONTINGEN may only access /admin/live (athlete transfer voting)
      if (role === "KONTINGEN") {
        if (pathname === "/admin/live") {
          return NextResponse.next();
        }
        return NextResponse.redirect(new URL("/dashboard", request.url));
      }

      // PANITIA cannot access ADMIN-only configuration, user, or audit log routes
      if (
        role === "PANITIA" &&
        ADMIN_ONLY_PREFIXES.some(
          (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
        )
      ) {
        return NextResponse.redirect(new URL("/admin", request.url));
      }
    }

    return NextResponse.next();
  } catch {
    return NextResponse.redirect(new URL("/login", request.url));
  }
}

export const config = {
  matcher: ["/admin/:path*", "/dashboard/:path*"],
};
