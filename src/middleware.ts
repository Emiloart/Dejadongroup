import { NextRequest, NextResponse } from "next/server";
import { publicSiteOnly } from "@/lib/launch";

// Preview instances must never accept submissions or call a live provider.
export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path === "/api/health") return NextResponse.next();
  if (publicSiteOnly && !path.startsWith("/api/")) {
    return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  if (!path.startsWith("/api/")) return NextResponse.next();
  if (
    publicSiteOnly ||
    process.env.VERCEL_ENV === "preview" ||
    (!process.env.DATABASE_URL &&
      (process.env.VERCEL || (process.env.NODE_ENV === "production" && process.env.DEJADON_ENV !== "test")))
  ) {
    const read = ["GET", "HEAD"].includes(request.method);
    if (publicSiteOnly || !read || !/^\/api\/(managed-media|media)\//.test(path)) {
      return NextResponse.json(
        { error: "This deployment is read-only. Submissions are unavailable." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
  }
  return NextResponse.next();
}
export const config = {
  matcher: ["/api/:path*", "/login", "/admin/:path*", "/admin-activate", "/dashboard/:path*", "/partner-programme/payment"],
};
