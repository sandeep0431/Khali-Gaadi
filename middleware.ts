import { NextRequest, NextResponse } from "next/server";
import { OPS_COOKIE_NAME, verifyOpsToken } from "./lib/auth";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isOpsLogin = pathname === "/ops/login" || pathname === "/api/ops/login";
  if (isOpsLogin) {
    return NextResponse.next();
  }

  const isProtectedPage = pathname === "/ops" || pathname.startsWith("/ops/");
  const isProtectedApi = pathname.startsWith("/api/ops/");

  if (!isProtectedPage && !isProtectedApi) {
    return NextResponse.next();
  }

  const token = req.cookies.get(OPS_COOKIE_NAME)?.value;
  const session = await verifyOpsToken(token);

  if (!session) {
    if (isProtectedApi) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    const loginUrl = new URL("/ops/login", req.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/ops/:path*", "/api/ops/:path*"],
};
