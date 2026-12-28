"use client";
import { useRef, useState, type FormEvent } from "react";
import { ChevronDown, LockKeyhole } from "lucide-react";
import { AuthPasswordField } from "@/components/auth-form-ui";

export function AdminReauthenticate() {
  const [open, setOpen] = useState(false);
  const [change, setChange] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(change ? "/api/admin/governance/password" : "/api/admin/governance/reauthenticate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: data.get("password"), newPassword: data.get("newPassword") })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Check your current password and try again.");
      setMessage(change ? "Password changed. Other sessions have been signed out." : "Password confirmed for ten minutes.");
      setOpen(false);
      requestAnimationFrame(() => trigger.current?.focus());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Unable to confirm. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={open ? "w-full max-w-md text-sm" : "text-sm"}>
      <button type="button" ref={trigger} disabled={busy} aria-expanded={open}
        className="inline-flex min-h-11 items-center gap-2 text-left font-semibold text-orangeAction hover:underline"
        onClick={() => { setOpen(!open); setChange(false); setMessage(""); setError(""); }}>
        <LockKeyhole aria-hidden="true" size={16} />Confirm password for sensitive actions
        <ChevronDown aria-hidden="true" size={18} className={open ? "rotate-180" : ""} />
      </button>
      {open && (
        <form onSubmit={submit} className="my-2 space-y-4 rounded-card border border-ink/15 bg-white p-4">
          <AuthPasswordField label="Current administrator password" name="password" required autoComplete="current-password" />
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" checked={change} disabled={busy} onChange={(event) => { setChange(event.target.checked); setError(""); }} />
            Change my password
          </label>
          {change && <AuthPasswordField label="New administrator password" hint="Use 12–128 characters. This will sign you out of other sessions." name="newPassword" required minLength={12} maxLength={128} autoComplete="new-password" />}
          {error && <p role="alert" className="text-red-800">{error}</p>}
          <button disabled={busy} className="min-h-11 rounded-card bg-ink px-4 py-2 font-semibold text-white disabled:opacity-60">
            {busy ? "Checking…" : change ? "Change password" : "Confirm password"}
          </button>
        </form>
      )}
      <p role="status" className="text-green-900">{message}</p>
    </div>
  );
}
