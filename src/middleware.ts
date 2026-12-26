import { NextRequest, NextResponse } from "next/server";

// Preview instances must never accept submissions or call a live provider.
export function middleware(request: NextRequest) {
  if (
    process.env.VERCEL_ENV === "preview" ||
    (!process.env.DATABASE_URL &&
      (process.env.VERCEL || (process.env.NODE_ENV === "production" && process.env.DEJADON_ENV !== "test")))
  ) {
    const read = ["GET", "HEAD"].includes(request.method);
    if (!read || !/^\/api\/(managed-media|media)\//.test(request.nextUrl.pathname)) {
      return NextResponse.json(
        { error: "This deployment is read-only. Submissions are unavailable." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
  }
  return NextResponse.next();
}
export const config = { matcher: "/api/:path*" };
