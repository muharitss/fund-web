import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth/config";

const { auth } = NextAuth(authConfig);

function isProtectedUserSubpath(pathname: string): boolean {
  return pathname.startsWith("/akun/");
}

function isOrganizerPath(pathname: string): boolean {
  return pathname === "/organizer" || pathname.startsWith("/organizer/");
}

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

function isAdminApiPath(pathname: string): boolean {
  return pathname === "/api/admin" || pathname.startsWith("/api/admin/");
}

export interface MiddlewareRequestLike {
  method: string;
  nextUrl: { pathname: string; search: string; origin: string };
  auth?: { user?: { id?: string; role?: string } } | null;
}

export function evaluateMiddleware(
  req: MiddlewareRequestLike,
  isProd: boolean = process.env.NODE_ENV === "production",
): NextResponse {
  const { pathname, search } = req.nextUrl;

  if (isProd && (pathname === "/dev" || pathname.startsWith("/dev/"))) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const user = req.auth?.user;

  if (isAdminApiPath(pathname)) {
    if (!user?.id) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan" },
        { status: 401 },
      );
    }
    return NextResponse.next();
  }

  const requiresAuth =
    isProtectedUserSubpath(pathname) ||
    isOrganizerPath(pathname) ||
    isAdminPath(pathname);

  if (!requiresAuth) {
    return NextResponse.next();
  }

  if (!user?.id) {
    const loginUrl = new URL("/masuk", req.nextUrl.origin);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export default auth((req) => evaluateMiddleware(req));

export const config = {
  matcher: [
    "/dev",
    "/dev/:path*",
    "/akun/:path+",
    "/organizer",
    "/organizer/:path*",
    "/admin",
    "/admin/:path*",
    "/api/admin/:path*",
  ],
};
