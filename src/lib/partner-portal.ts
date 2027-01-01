import { partnerPortal, publicSiteOnly } from "@/lib/launch";

export function renderProduction() {
  return process.env.RENDER === "true" && process.env.DEJADON_ENV === "production";
}

export function partnerPortalEnabled() {
  return publicSiteOnly && partnerPortal && process.env.DEJADON_ENV === "production" &&
    process.env.VERCEL_ENV !== "preview" && Boolean(process.env.DATABASE_URL) &&
    (process.env.PARTNER_PROXY_SECRET?.length ?? 0) >= 32;
}

// Only the public domain proxy may supply the visitor address and proxy a session.
export function trustedPartnerRequest(request: Request) {
  return (partnerPortalEnabled() || renderProduction()) && (process.env.PARTNER_PROXY_SECRET?.length ?? 0) >= 32 &&
    request.headers.get("x-dejadon-portal") === process.env.PARTNER_PROXY_SECRET;
}

export function portalPaymentsEnabled() {
  return (partnerPortalEnabled() || renderProduction()) && process.env.PARTNER_LIVE_CHECKOUT === "true" &&
    Boolean(process.env.PAYSTACK_SECRET_KEY?.startsWith("sk_live_"));
}
