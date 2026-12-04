import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Expose the current request pathname to Server Components (specifically the
// root layout) via a request header. The root layout uses it to decide whether
// to render the app chrome (Nav / BottomDock / footer): the portal hub at "/"
// is chrome-free, every other route gets the full chrome.
//
// Next.js 16 renamed the "middleware" file convention to "proxy"; this runs on
// the Node.js runtime by default and only mutates a request header.
export function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  // Run on page routes; skip API routes and static assets. "/" is matched so
  // the hub can be detected and rendered without chrome.
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|icon.svg|manifest.json|sw.js).*)",
  ],
};
