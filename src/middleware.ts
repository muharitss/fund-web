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

export default auth((req) => {
  const { pathname, search } = req.nextUrl;

  if (
    process.env.NODE_ENV === "production" &&
    (pathname === "/dev" || pathname.startsWith("/dev/"))
  ) {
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
    if (user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Akses ditolak" },
        { status: 403 },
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

  if (isAdminPath(pathname) && user.role !== "ADMIN") {
    return new NextResponse("Akses ditolak", { status: 403 });
  }

  if (
    isOrganizerPath(pathname) &&
    user.role !== "ORGANIZER" &&
    user.role !== "ADMIN"
  ) {
    return new NextResponse("Akses ditolak", { status: 403 });
  }

  return NextResponse.next();
});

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
