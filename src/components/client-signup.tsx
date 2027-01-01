"use client";

import { useState, type FormEvent } from "react";
import { authButtonClass, authInputClass, AuthPasswordField } from "@/components/auth-form-ui";

export function ClientSignup({ onActivate, onSignIn, onCreated }: { onActivate: () => void; onSignIn: () => void; onCreated: (email: string) => void }) {
  const [challenge, setChallenge] = useState("");
  const [status, setStatus] = useState<"pending" | "registered" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const address = String(form.get("email") || "").trim();
    if (form.get("password") !== form.get("confirmPassword")) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/client/signup", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: challenge ? "verify" : "send", email: address,
          fullName: form.get("fullName"), phone: form.get("phone"),
          ...(challenge ? { challenge, code: form.get("code"), password: form.get("password") } : {}),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Please try again.");
      if (result.status === "created") onCreated(address);
      else if (challenge) setStatus(result.status);
      else { setEmail(address); setChallenge(result.challenge); }
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Please try again."); }
    finally { setBusy(false); }
  }

  if (status) return <div className="mt-5 space-y-4 rounded-xl bg-warm p-5" role="status">
    <h2 className="text-2xl">{status === "registered" ? "You already have an account" : "We found your client record"}</h2>
    <p className="text-sm leading-6 text-stone-700">{status === "registered"
      ? "Sign in with your existing password. We haven’t changed it."
      : "Our team already has a record for this email. Use your activation token to open it, or contact us if you need one."}</p>
    <button type="button" className={authButtonClass} onClick={status === "registered" ? onSignIn : onActivate}>
      {status === "registered" ? "Sign in to your account" : "I have an activation token"}
    </button>
    <a href="/contact" className="inline-block text-sm font-semibold text-orange-700 underline">Contact our team</a>
  </div>;

  return <form onSubmit={submit} className="mt-5 space-y-4">
    <div aria-live="polite"><h2 className="text-2xl sm:text-3xl">{challenge ? "Verify your email" : "Sign up as a client"}</h2>
      <p className="mt-2 break-words text-sm leading-6 text-stone-600">{challenge
        ? `Enter the six-digit code sent to ${email}. It expires in ten minutes.`
        : "Create a free account. Choose a password, verify your email, then sign in."}</p></div>
    <div hidden={Boolean(challenge)} className="space-y-4">
      <label className="block text-sm font-semibold">Full name<input className={authInputClass} name="fullName" required autoComplete="name" minLength={2} maxLength={120} readOnly={busy || !!challenge} /></label>
      <label className="block text-sm font-semibold">Email address<input className={authInputClass} name="email" type="email" required autoComplete="email" maxLength={254} readOnly={busy || !!challenge} /></label>
      <label className="block text-sm font-semibold">Phone number<input className={authInputClass} name="phone" type="tel" required autoComplete="tel" minLength={7} maxLength={40} readOnly={busy || !!challenge} /></label>
      <AuthPasswordField label="Password" name="password" required readOnly={busy || !!challenge} minLength={10} maxLength={128} autoComplete="new-password" placeholder="At least 10 characters" />
      <AuthPasswordField label="Confirm password" name="confirmPassword" required readOnly={busy || !!challenge} minLength={10} maxLength={128} autoComplete="new-password" />
    </div>
    {challenge && <label className="block text-sm font-semibold">Verification code<input autoFocus className={authInputClass} name="code" required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} /></label>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <button className={authButtonClass} disabled={busy} type="submit">{busy ? "Please wait…" : challenge ? "Verify email" : "Send verification code"}</button>
    <button className="min-h-11 w-full text-sm font-semibold text-orange-700 underline" type="button" disabled={busy}
      onClick={() => { if (!challenge) onActivate(); else { setError(""); setChallenge(""); } }}>
      {challenge ? "Edit details or request a new code" : "Already have a token? Activate your account"}
    </button>
  </form>;
}
