"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { foodDashboard, packageReviewHref, type PackageFrequency } from "@/lib/food-packages";

export function FoodPackageConfirmation({ slug, month, frequency, fingerprint, consentText }: {
  slug: string;
  month: string;
  frequency: PackageFrequency;
  fingerprint: string;
  consentText: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/client/services/food_package_savings", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add-package", slug, month, frequency, fingerprint: form.get("fingerprint"), agree: form.get("agree") === "on" })
      });
      if (response.status === 401) {
        window.location.replace(`/login?role=client&next=${encodeURIComponent(packageReviewHref(slug, month, frequency))}`);
        return;
      }
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "Unable to add this package.");
      window.location.replace(foodDashboard);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Check your dashboard and try again.");
      setBusy(false);
    }
  }
  return (
    <form onSubmit={confirm} className="mt-5 space-y-4">
      <input type="hidden" name="fingerprint" value={fingerprint} />
      <label className="flex items-start gap-3 text-sm leading-6">
        <input type="checkbox" name="agree" required disabled={busy} className="mt-1" />
        {consentText}
      </label>
      {error && <p role="alert" className="text-sm text-red-800">{error} <Link href="/dashboard/client" className="font-semibold underline">View dashboard</Link></p>}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <button type="submit" disabled={busy} className="min-h-12 rounded-xl bg-forest px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">
          {busy ? "Adding package…" : "Confirm and add to my dashboard"}
        </button>
        <Link href={`/marketplace/${slug}?month=${month}&frequency=${frequency}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-agriculture underline">Change selection</Link>
      </div>
    </form>
  );
}
