import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { HOST_SESSION_COOKIE, verifyHostToken } from "@/lib/auth";

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (pathname === "/host/login") {
    return NextResponse.next();
  }

  const token = request.cookies.get(HOST_SESSION_COOKIE)?.value ?? "";
  const valid = await verifyHostToken(token);
  if (!valid) {
    const loginUrl = new URL("/host/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/host/:path*"],
};
