"use client";

import Link from "next/link";
import { publicSiteOnly } from "@/lib/launch";
import { useState } from "react";
import { ArrowRight, CalendarDays } from "lucide-react";
import {
  packageMoney, packageReviewHref, packageRates, startMonths, type FoodPackage, type PackageFrequency
} from "@/lib/food-packages";

export function FoodPackagePicker({ item, initialMonth, initialFrequency, signedIn, today }: {
  item: FoodPackage;
  today: string;
  initialMonth: typeof startMonths[number];
  initialFrequency: PackageFrequency;
  signedIn: boolean;
}) {
  const [month, setMonth] = useState(initialMonth);
  const [frequency, setFrequency] = useState(initialFrequency);
  const rates = packageRates(item, month, today);
  const review = packageReviewHref(item.slug, month, frequency);
  return (
    <div className="mt-6 rounded-2xl border border-forest/15 bg-warm/60 p-4 sm:p-6">
      <h2 className="text-2xl font-semibold text-forest">Choose your contributions</h2>
      <label className="mt-4 block text-sm font-semibold">Start month
        <select value={month} onChange={(event) => setMonth(startMonths[event.target.selectedIndex])}
          className="mt-2 w-full rounded-lg border bg-white px-3 py-2 font-normal">
          {startMonths.map((name) => <option key={name} value={name}>1 {name} 2027</option>)}
        </select>
      </label>
      <fieldset className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-3">
        <legend className="sr-only">Contribution frequency</legend>
        {(["daily", "monthly"] as const).map((value) => (
          <label key={value} className={`cursor-pointer rounded-xl border px-3 py-3 text-sm ${value === frequency ? "border-forest bg-white text-forest ring-1 ring-forest" : "border-ink/20 bg-white text-stone-600"}`}>
            <span className="flex items-center justify-between gap-1 capitalize">
              {value}
              <input type="radio" name="frequency" value={value} checked={value === frequency} onChange={() => setFrequency(value)} />
            </span>
            <strong className="mt-1 block text-lg tabular-nums">{packageMoney(rates[value])}</strong>
          </label>
        ))}
      </fieldset>
      <div aria-live="polite" aria-atomic="true" className="my-5 border-t border-forest/15 pt-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-forest"><CalendarDays aria-hidden className="h-4 w-4 shrink-0" />Ends 30 November 2027</p>
        <p className="mt-2 text-sm text-stone-600">Your {frequency} amount adjusts to your confirmed payments and the time left.</p>
      </div>
      {publicSiteOnly ? <p className="text-sm font-semibold text-forest">Online enrolment is not open yet. Contact our team for package information.</p> : <>
      <Link href={signedIn ? review : `/login?role=client&next=${encodeURIComponent(review)}`} prefetch={false}
        className="site-button flex min-h-12 items-center justify-center gap-2 rounded-xl bg-orangeAction px-3 py-3 text-center text-sm font-semibold text-white hover:bg-orange-800">
        {signedIn ? "Add to my dashboard" : "Sign in to add to my dashboard"} <ArrowRight aria-hidden className="h-4 w-4 shrink-0" />
      </Link>
      <p className="mt-3 text-xs leading-5 text-stone-600">{signedIn ? "Review and confirm on the next screen." : "Your selection will be ready to review after sign-in."} No payment is taken when you add a package.</p>
      </>}
    </div>
  );
}
