"use client";

import { useRef, useState, type FormEvent } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { GlidingPills } from "@/components/gliding-pills";
import { enquiryLimits, enquiryTopics } from "@/lib/enquiries";
import { companyContact } from "@/lib/site-data";
import { getProductInquiryHref, type MarketplaceProduct } from "@/lib/marketplace-data";

const fieldClass = "mt-2 block min-h-12 w-full rounded-xl border bg-white px-4 py-3 text-base font-normal text-ink";

export function EnquiryForm({ product }: { product?: Pick<MarketplaceProduct, "slug" | "name"> }) {
  const [topic, setTopic] = useState("general");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");
  const requestId = useRef<string | null>(null);
  const sending = state === "sending";
  const sent = state === "sent";
  const label = product ? "Send enquiry" : "Send message";
  const confirmation = product ? "Enquiry sent" : "Message sent";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || sent) return;
    const data = new FormData(event.currentTarget);
    setState("sending");
    setError("");
    try {
      // Reuse the same provider key if a response was lost and the draft is unchanged.
      requestId.current ??= crypto.randomUUID();
      const response = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(data), product: product?.slug, requestId: requestId.current }),
        signal: AbortSignal.timeout(22000)
      });
      const result = await response.json();
      if (!response.ok || result.sent !== true) {
        setError(result.error || "We couldn’t confirm sending. Please try again.");
        setState("error");
        return;
      }
      setState("sent");
    } catch {
      setState("error");
      setError("We couldn’t confirm sending. Check your connection and try again.");
    }
  }

  return (
    <form aria-label={product ? `Enquire about ${product.name}` : "Contact our team"} method="post"
      className="space-y-5" onSubmit={submit} onReset={(event) => {
        requestId.current = null;
        setTopic("general");
        setState("idle");
        event.currentTarget.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
      }} onChange={() => {
        requestId.current = null;
        if (state === "error") setState("idle");
      }}>
      {!product && <GlidingPills name="topic" legend="Enquiry topic" options={enquiryTopics} value={topic}
        onChange={setTopic} disabled={sending || sent} />}
      <div className="grid gap-4 lg:grid-cols-2">
        <label className="text-sm font-semibold">Your name
          <input name="name" autoComplete="name" required maxLength={enquiryLimits.name} readOnly={sending || sent} className={fieldClass} />
        </label>
        <label className="text-sm font-semibold">Email address
          <input name="email" type="email" autoComplete="email" required maxLength={enquiryLimits.email} readOnly={sending || sent} className={fieldClass} />
        </label>
      </div>
      <label className="block text-sm font-semibold">Message
        <textarea name="message" rows={4} maxLength={enquiryLimits.message} required readOnly={sending || sent}
          placeholder={product ? "Include the quantity you need and your location." : "How can we help?"} className={fieldClass} />
      </label>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <button type="submit" disabled={sending || sent} aria-busy={sending}
          className={`enquiry-submit relative inline-flex min-h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-xl px-5 py-3 text-sm font-semibold text-white sm:w-48 ${sending || sent ? "bg-forest" : "bg-orangeAction hover:bg-orange-800"}`}>
          {sending && <LoaderCircle aria-hidden="true" size={18} className="motion-safe:animate-spin" />}
          {sent && <Check aria-hidden="true" size={18} />}
          {sent ? confirmation : sending ? "Sending…" : state === "error" ? "Try again" : label}
        </button>
        {sent ? (
          <button type="reset" className="min-h-11 text-sm font-semibold text-agriculture hover:underline">Send another</button>
        ) : (
          <a href={product ? getProductInquiryHref(product) : `mailto:${companyContact.email}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-agriculture hover:underline">Use your email app</a>
        )}
      </div>
      <p role="status" className={sent ? "text-sm font-medium text-forest" : "sr-only"}>
        {sending ? "Sending your message…" : sent ? `${confirmation}. Thank you. Our team will reply by email.` : ""}
      </p>
      {state === "error" && <p role="alert" className="text-sm font-medium text-red-800">{error}</p>}
    </form>
  );
}
