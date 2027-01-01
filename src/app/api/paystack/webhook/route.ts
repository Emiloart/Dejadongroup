import { createHash } from "node:crypto";
import { publicSiteOnly } from "@/lib/launch";
import { partnerPortalEnabled, renderProduction } from "@/lib/partner-portal";
import { database, hasDatabase, withPartnerData } from "@/lib/database";
import { confirmSavingsPayment, processSavingsRefunds, isSavingsReference } from "@/lib/savings-payments";
import { contentApiError } from "@/lib/content-api";
import { partnerJson } from "@/lib/partner-api";
import { confirmPartnerPayment, processPartnerRefund } from "@/lib/partner-payments";
import { validPaystackSignature } from "@/lib/partner-services";
import { readLimitedBody } from "@/lib/request-body";

export const runtime = "nodejs";
export async function POST(request: Request) {
  let raw: Buffer;
  try { raw = await readLimitedBody(request, 256 * 1024); } catch { return partnerJson({ error: "Invalid event." }, 400); }
  if (!validPaystackSignature(raw, request.headers.get("x-paystack-signature"))) return partnerJson({ error: "Invalid signature." }, 401);
  if (publicSiteOnly && (!partnerPortalEnabled() || !process.env.PAYSTACK_SECRET_KEY?.startsWith("sk_live_")))
    return partnerJson({ error: "Unavailable." }, 503);
  return withPartnerData(() => processEvent(raw));
}
async function processEvent(raw: Buffer) {
  try {
    const event = JSON.parse(raw.toString("utf8"));
    const fingerprint=createHash("sha256").update(raw).digest("hex");
    const reference=typeof event.event === "string" && event.event.startsWith("refund.")
      ? event.data?.transaction_reference : event.data?.reference;
    if (publicSiteOnly || renderProduction()) {
      // Ignore payments for other applications on the same merchant account.
      if (typeof reference !== "string" || !reference.startsWith("DJ-PAY-") || reference.length > 150 ||
          !(await database().query('SELECT 1 FROM partner_payments WHERE reference=$1 AND "providerMode"=$2', [reference, "live"])).rowCount)
        return partnerJson({ received: true });
    }
    const save=hasDatabase() && typeof event.event==="string" && typeof reference==="string";
    if(save) await database().query(`INSERT INTO provider_events(fingerprint,event,reference) VALUES ($1,$2,$3)
      ON CONFLICT (fingerprint) DO UPDATE SET attempts=provider_events.attempts+1`,[fingerprint,event.event.slice(0,100),reference.slice(0,150)]);
    if (event.event === "charge.success" && typeof event.data?.reference === "string") await (isSavingsReference(event.data.reference) ? confirmSavingsPayment(event.data.reference) : confirmPartnerPayment(event.data.reference));
    if (typeof event.event === "string" && event.event.startsWith("refund.") && typeof event.data?.transaction_reference === "string") await (isSavingsReference(event.data.transaction_reference) ? processSavingsRefunds(event.data.transaction_reference) : processPartnerRefund(event.data.transaction_reference));
    if(save) await database().query("UPDATE provider_events SET processed=now() WHERE fingerprint=$1",[fingerprint]);
    return partnerJson({ received: true });
  } catch (error) { return contentApiError(error); }
}
