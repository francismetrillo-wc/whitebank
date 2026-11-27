import { type NextRequest, NextResponse } from "next/server";

/**
 * Runs before every page request. It sends a visitor with no session cookie
 * to the sign-in page before any page starts to render.
 *
 * This is a convenience, not a permission check: it only looks at whether a
 * cookie is present. Whether the session is valid, and what its user may do,
 * is decided by the API on every call.
 */
export function proxy(request: NextRequest) {
  const hasSessionCookie = request.cookies.has("wb_session");
  const isSignInPage = request.nextUrl.pathname === "/sign-in";

  if (!hasSessionCookie && !isSignInPage) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Every page, but not Next.js's own assets or the favicon.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
