import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const protectedPaths = ["/dashboard", "/classes", "/api/classes"];
const authPaths = ["/login", "/register"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtected = protectedPaths.some((p) => pathname.startsWith(p));
  const isAuthPath = authPaths.some((p) => pathname.startsWith(p));

  if (!isProtected && !isAuthPath) {
    return NextResponse.next();
  }

  const sessionId = request.cookies.get("session_id")?.value;

  if (isProtected && !sessionId) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (isAuthPath && sessionId) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/classes/:path*",
    "/api/classes/:path*",
    "/login",
    "/register",
    "/api/auth/:path*",
  ],
};
