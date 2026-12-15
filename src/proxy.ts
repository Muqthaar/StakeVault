import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { env } from "@/lib/env";

const COOKIE = "sv_session";
const secret = new TextEncoder().encode(env.AUTH_SECRET);

const protectedPrefixes = [
  "/home",
  "/portfolio",
  "/investments",
  "/my-projects",
  "/admin",
  "/profile",
  "/invest",
];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const needsAuth = protectedPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  const token = request.cookies.get(COOKIE)?.value;

  if (!needsAuth) return NextResponse.next();

  if (!token) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  try {
    const { payload } = await jwtVerify(token, secret);
    if (isAdmin && payload.role !== "ADMIN") {
      const url = request.nextUrl.clone();
      url.pathname = "/home";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  } catch {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
}

export const config = {
  matcher: [
    "/home/:path*",
    "/portfolio/:path*",
    "/investments/:path*",
    "/my-projects/:path*",
    "/admin/:path*",
    "/profile/:path*",
    "/invest/:path*",
    "/home",
    "/portfolio",
    "/investments",
    "/my-projects",
    "/admin",
    "/profile",
    "/invest",
  ],
};