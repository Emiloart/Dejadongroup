import { withPartnerData } from "@/lib/database";
import { authorizedReconciliation, partnerJson } from "@/lib/partner-api";
import { contentApiError } from "@/lib/content-api";
import { reconcileSavingsPayments } from "@/lib/savings-payments";
import { reconcilePartnerPayments } from "@/lib/partner-payments";
import { paystack, serviceConfiguration } from "@/lib/partner-services";

export const runtime = "nodejs";
export const maxDuration = 60;

// Operator-only, read-only credential check. No customer records, amounts or
// credentials are returned. Never initialize a charge to check connectivity.
export async function GET(request: Request) {
  if (!authorizedReconciliation(request)) return partnerJson({ error: "Unauthorized." }, 401);
  const configured = serviceConfiguration();
  if (!process.env.PAYSTACK_SECRET_KEY?.startsWith("sk_live_"))
    return partnerJson({ live: false, authenticated: false }, 503);
  try {
    await paystack("/transaction/totals");
    return partnerJson({ live: true, authenticated: true, checkout: configured.payments, email: configured.email });
  } catch {
    return partnerJson({ live: true, authenticated: false }, 503);
  }
}

export async function POST(request: Request) {
  if (!authorizedReconciliation(request)) return partnerJson({ error: "Unauthorized." }, 401);
  return withPartnerData(reconcile);
}
async function reconcile() {
  try { const partners = await reconcilePartnerPayments(); const savings = await reconcileSavingsPayments(); return partnerJson({ ...partners, savings }); }
  catch (error) { return contentApiError(error); }
}
