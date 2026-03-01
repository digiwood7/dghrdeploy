import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow setup pages, login, API routes, and static assets
  if (
    pathname.startsWith("/setup") ||
    pathname.startsWith("/api/setup") ||
    pathname === "/login" ||
    pathname === "/" ||
    pathname.startsWith("/api/")
  ) {
    return NextResponse.next();
  }

  // Check auth via cookie
  const employeeId = request.cookies.get("employee_id")?.value;
  if (!employeeId) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icons|manual|.*\\..*).*)",
  ],
};
