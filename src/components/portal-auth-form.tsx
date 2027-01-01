"use client";

import { useEffect, useState } from "react";
import { Check, Handshake, Sprout } from "lucide-react";
import { ClientAuthForm } from "@/components/client-auth-form";
import { PartnerAuthForm } from "@/components/partner-auth-form";
import type { DashboardRole } from "@/types/site";

export function PortalAuthForm({ paymentNotice, registrationPaused, initialRole, initialMode, referral, nextPath, hideRoleChooser = false, onSuccess }: { paymentNotice?: string; registrationPaused?: boolean; initialRole: DashboardRole; initialMode?: "signin" | "signup" | "activate"; referral?: string; nextPath?: string; hideRoleChooser?: boolean; onSuccess?: () => void }) {
  const [role, setRole] = useState(initialRole);
  useEffect(() => setRole(initialRole), [initialRole]);
  return <div>
    {!hideRoleChooser ? <div role="group" aria-label="Account type"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-500">Choose your portal</p><div className="mt-2 grid grid-cols-2 gap-2">{(["partner", "client"] as const).map((option) => {
      const selected = role === option;
      const Icon = option === "partner" ? Handshake : Sprout;
      return <button key={option} type="button" aria-label={option === "partner" ? "Partner" : "Client"} aria-pressed={selected} onClick={() => setRole(option)} className={`relative flex min-h-12 min-w-0 flex-col items-start rounded-xl border px-3 py-2 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700 sm:p-4 ${selected ? "border-agriculture bg-agriculture/5 ring-1 ring-agriculture/10" : "border-stone-200 hover:border-stone-400"}`}>
        <Icon aria-hidden="true" className={`mb-2 hidden h-5 w-5 sm:block ${selected ? "text-agriculture" : "text-stone-500"}`} />
        {selected ? <Check aria-hidden="true" className="absolute right-2 top-3 h-4 w-4 text-agriculture" /> : null}
        <span className="block pr-4 text-sm font-semibold capitalize text-ink">{option}</span><span className="mt-1 block text-xs leading-5 text-stone-600">{option === "partner" ? "Membership & referrals" : "Property & savings"}</span>
      </button>;
    })}</div></div> : null}
    {role === "partner" && paymentNotice && <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-950">{paymentNotice}</p>}
    {role === "client" ? <ClientAuthForm initialMode={initialMode} nextPath={nextPath} onSuccess={onSuccess} /> : <PartnerAuthForm registrationPaused={registrationPaused} initialMode={initialMode === "activate" ? "signin" : initialMode} referral={referral} nextPath={nextPath} onSuccess={onSuccess} />}
  </div>;
}
