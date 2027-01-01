import { createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { checkClientAuthRequest, readClientBody } from "@/lib/client-auth";
import { checkAttempt, type AttemptEntry } from "@/lib/attempt-limiter";
import { ContentError, contentApiError } from "@/lib/content-api";
import { sendSignupCode } from "@/lib/partner-services";
import { emailField, textField } from "@/lib/partner-validation";
import { getAdminClients, saveClientRecord } from "@/lib/client-store";
import { storageTransaction } from "@/lib/site-storage";
import { appendAudit } from "@/lib/admin-audit";

export const runtime = "nodejs";
const attempts = new Map<string, AttemptEntry>();
const lifetime = 10 * 60 * 1000;
const json = (body: object) => NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });

// The proof binds the email code to this exact application. Only the browser
// holds the challenge. Do not create records or store contact details before verification.
export async function POST(request: Request) {
  const denied = await checkClientAuthRequest(request);
  if (denied) return denied;
  try {
    const input = await readClientBody(request);
    const email = emailField(input.email);
    const fullName = textField(input.fullName, "full name", 120, true);
    const phone = textField(input.phone, "phone number", 40, true);
    if (fullName.length < 2 || /[\r\n]/.test(fullName)) throw new ContentError("Enter your full name.");
    if (!/^[+()0-9 .-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, "")))
      throw new ContentError("Enter a valid phone number.");
    if (/[,;<>]/.test(email)) throw new ContentError("Enter one valid email address.");
    const key = process.env.RATE_LIMIT_KEY;
    if (!key || key.length < 32) throw new ContentError("Registration is temporarily unavailable.", 503);
    const sign = (nonce: string, expires: number, code: string) => createHmac("sha256", key)
      .update(JSON.stringify(["client-signup", fullName, email, phone, nonce, expires, code])).digest();
    if (input.action === "send") {
      if (!(await checkAttempt("client:signup:send", attempts, "send:" + email, 3, lifetime)).allowed)
        throw new ContentError("Please wait ten minutes before requesting more codes.", 429);
      const nonce = randomUUID();
      const expires = Date.now() + lifetime;
      const code = String(randomInt(100000, 1000000));
      await sendSignupCode("client", email, code, nonce);
      return json({ challenge: [nonce, expires, sign(nonce, expires, code).toString("hex")].join(".") });
    }
    if (input.action !== "verify") throw new ContentError("Request a verification code first.");
    const code = textField(input.code, "verification code", 6, true);
    const proof = /^([a-f0-9-]{36})\.(\d{13})\.([a-f0-9]{64})$/.exec(textField(input.challenge, "challenge", 120, true));
    if (!proof || Number(proof[2]) <= Date.now()) throw new ContentError("Request a new verification code.");
    if (!(await checkAttempt("client:signup:verify", attempts, "verify:" + email, 5, lifetime)).allowed)
      throw new ContentError("Too many attempts. Try again in ten minutes.", 429);
    if (!/^\d{6}$/.test(code) || !timingSafeEqual(sign(proof[1], Number(proof[2]), code), Buffer.from(proof[3], "hex")))
      throw new ContentError("Check your verification code and try again.");
    return await storageTransaction(async () => {
      // Never link an existing account, issue a session or grant a service here.
      const existing = (await getAdminClients()).find(item => item.email === email);
      if (existing) return json({ status: existing.activatedAt ? "registered" : "pending" });
      const record = await saveClientRecord({ email, fullName, phone, verified: false });
      await appendAudit({ actorId: "system:client-signup", action: "client.registration.requested",
        resource: "client", resourceId: record.id });
      return json({ status: "pending" });
    });
  } catch (error) { return contentApiError(error); }
}
