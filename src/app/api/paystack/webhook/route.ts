import { createHash } from "node:crypto";
import { database, hasDatabase } from "@/lib/database";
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
  try {
    const event = JSON.parse(raw.toString("utf8"));
    const fingerprint=createHash("sha256").update(raw).digest("hex");
    const reference=event.data?.reference || event.data?.transaction_reference;
    const save=hasDatabase() && typeof event.event==="string" && typeof reference==="string";
    if(save) await database().query(`INSERT INTO provider_events(fingerprint,event,reference) VALUES ($1,$2,$3)
      ON CONFLICT (fingerprint) DO UPDATE SET attempts=provider_events.attempts+1`,[fingerprint,event.event.slice(0,100),reference.slice(0,150)]);
    if (event.event === "charge.success" && typeof event.data?.reference === "string") await (isSavingsReference(event.data.reference) ? confirmSavingsPayment(event.data.reference) : confirmPartnerPayment(event.data.reference));
    if (typeof event.event === "string" && event.event.startsWith("refund.") && typeof event.data?.transaction_reference === "string") await (isSavingsReference(event.data.transaction_reference) ? processSavingsRefunds(event.data.transaction_reference) : processPartnerRefund(event.data.transaction_reference));
    if(save) await database().query("UPDATE provider_events SET processed=now() WHERE fingerprint=$1",[fingerprint]);
    return partnerJson({ received: true });
  } catch (error) { return contentApiError(error); }
}
