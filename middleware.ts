import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "ixi_session";

const publicPaths = ["/login", "/share"];

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isPublic = publicPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  const isApiAuth = pathname.startsWith("/api/auth/otp");
  const isApiShare = pathname.startsWith("/api/share/");
  const isApiFiles = pathname.startsWith("/api/files");

  if (isPublic || isApiAuth || isApiShare || isApiFiles || pathname.startsWith("/_next")) {
    return NextResponse.next();
  }

  const hasSessionCookie = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  if (!hasSessionCookie) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"]
};
