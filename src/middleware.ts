import { NextRequest, NextResponse } from "next/server";
import { publicSiteOnly } from "@/lib/launch";
import { partnerPortalEnabled, renderProduction, trustedPartnerRequest } from "@/lib/partner-portal";

// Preview instances must never accept submissions or call a live provider.
export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (path === "/api/health") return NextResponse.next();
  if (renderProduction() && !publicSiteOnly && /^\/(admin(?:-activate)?|login|dashboard|partner-programme\/payment|api)(?:\/|$)/i.test(path)) {
    if (path === "/api/paystack/webhook" || path === "/api/internal/partner-payments/reconcile")
      return NextResponse.next(); // These handlers authenticate the raw signature or the operator token.
    if (!trustedPartnerRequest(request) || !process.env.DATABASE_URL)
      return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
    const headers = new Headers(request.headers);
    headers.set("x-forwarded-for", request.headers.get("x-dejadon-client") || "unknown");
    headers.delete("x-dejadon-portal");
    const result = NextResponse.next({ request: { headers } });
    result.headers.set("Cache-Control", "private, no-store");
    return result;
  }
  if (partnerPortalEnabled()) {
    const post = request.method === "POST";
    if ((post && path === "/api/paystack/webhook" && process.env.PAYSTACK_SECRET_KEY?.startsWith("sk_live_")) ||
        (path === "/api/internal/partner-payments/reconcile" && (post || request.method === "GET"))) {
      // These two entry points authenticate the provider or scheduler themselves.
      return NextResponse.next();
    }
    const page = /^\/(login|partner-programme\/payment|dashboard\/partner(?:\/profile)?)$/.test(path);
    const api = /^\/api\/partner\/(register|session|verify|resend|profile|tiers|benefits|quote|checkout|confirm|cancel)$/.test(path);
    if ((api || (page && ["GET", "HEAD"].includes(request.method))) &&
        trustedPartnerRequest(request)) {
      const response = NextResponse.next();
      response.headers.set("Cache-Control", "private, no-store");
      return response;
    }
  }
  if (process.env.DEJADON_ENV === "staging" && process.env.RENDER === "true") {
    const key = process.env.STAGING_ACCESS_KEY;
    // The gateway can't attach a staging header. The route still verifies the
    // signature on the raw payload and checks the payment against Paystack.
    const testWebhook = path === "/api/paystack/webhook" && request.method === "POST" &&
      process.env.PAYSTACK_SECRET_KEY?.startsWith("sk_test_");
    if (!key || key.length < 32 || (!testWebhook && request.headers.get("x-dejadon-staging") !== key)) {
      return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
    }
  }
  if (publicSiteOnly && !path.startsWith("/api/") &&
    /^\/(admin(?:-activate)?|login|dashboard|partner-programme\/payment)(?:\/|$)/.test(path)) {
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
  matcher: ["/((?!_next/static|_next/image).*)"],
};
