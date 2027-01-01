import { NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/admin-auth";
import { checkAttempt, type AttemptEntry } from "@/lib/attempt-limiter";
import { ContentError, contentApiError, readContentBody } from "@/lib/content-api";
import { enquiryLimits, enquiryTopics } from "@/lib/enquiries";
import { getPublishedProduct } from "@/lib/marketplace-store";
import { companyContact } from "@/lib/site-data";
import { serviceConfiguration } from "@/lib/partner-services";

export const runtime = "nodejs";
const attempts = new Map<string, AttemptEntry>();

function field(value: unknown, max: number) {
  return typeof value === "string" && value.length <= max ? value.trim() : "";
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Refresh the page and try again." }, { status: 403 });
  try {
    const address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!(await checkAttempt("enquiry", attempts, address, 5, 15 * 60 * 1000)).allowed) {
      throw new ContentError("Please wait 15 minutes or contact us directly by email.", 429);
    }
    const body = await readContentBody(request);
    const name = field(body.name, enquiryLimits.name);
    const email = field(body.email, enquiryLimits.email);
    const message = field(body.message, enquiryLimits.message);
    if (!name || /[\r\n]/.test(name) || !message) throw new ContentError("Enter your name and a message.");
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) throw new ContentError("Enter a valid reply email address.");
    if (typeof body.requestId !== "string" || !/^[a-f0-9-]{36}$/i.test(body.requestId)) {
      throw new ContentError("Refresh the page and try again.");
    }

    let topic = enquiryTopics.find((item) => item.value === body.topic)?.label;
    if (body.product !== undefined) {
      const product = await getPublishedProduct(field(body.product, 160));
      if (!product) throw new ContentError("This product is unavailable. Please contact our team directly.", 404);
      topic = `Product enquiry about ${product.name.replace(/[\r\n]/g, " ")}`;
    }
    if (!topic) throw new ContentError("Choose an enquiry topic.");

    const { RESEND_API_KEY, RESEND_FROM } = process.env;
    if (!serviceConfiguration().email || !RESEND_API_KEY || !RESEND_FROM) throw new ContentError("Online enquiries are unavailable. Please use the email link below.", 503);
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `enquiry/${body.requestId}`
      },
      body: JSON.stringify({
        from: RESEND_FROM,
        to: [companyContact.email],
        reply_to: email,
        subject: `Website enquiry | ${topic}`,
        text: `From ${name} <${email}>\nTopic: ${topic}\n\n${message}`
      }),
      signal: AbortSignal.timeout(15000),
      cache: "no-store"
    });
    const receipt = response.ok && await response.json();
    if (!receipt?.id) throw new ContentError("We couldn’t send your message. Please retry or use the email link below.", 502);
    return NextResponse.json({ sent: true });
  } catch (error) {
    if (error instanceof ContentError) return contentApiError(error);
    return NextResponse.json({ error: "We couldn’t confirm sending. Please retry or use the email link below." }, { status: 502 });
  }
}
