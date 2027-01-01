// Build-time switch shared by the public UI and the server-side access guards.
export const publicSiteOnly = process.env.NEXT_PUBLIC_SITE_ONLY === "true";
// The interim release exposes only the partner portal alongside public pages.
export const partnerPortal = process.env.NEXT_PUBLIC_PARTNER_PORTAL === "true";
export const showPartnerAccess = !publicSiteOnly || partnerPortal;
