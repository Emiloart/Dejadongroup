// Build-time switch shared by the public UI and the server-side access guards.
export const publicSiteOnly = process.env.NEXT_PUBLIC_SITE_ONLY === "true";
