import Link from "next/link";
import { serviceAssignments } from "@/lib/client-services";
import { clientSavingsView } from "@/lib/savings-store";
import { serviceLabels, servicePaths, savingsMoney } from "@/lib/savings-types";
import { ClientOverview } from "@/components/client-overview";
import { PackageContributions } from "@/components/package-contributions";
import type { ClientDetails } from "@/lib/client-types";

export async function ClientServicesOverview({ client }: { client: ClientDetails }) {
  if (!client.verified) return <>
    <h1 className="text-4xl">Your client account</h1>
    <p className="mt-3 break-all text-sm">Client ID <strong className="select-all font-mono">{client.id}</strong></p>
    <section className="mt-7 max-w-2xl rounded-card border border-ink/10 bg-white p-6">
      <h2 className="break-words text-2xl">Welcome, {client.fullName}</h2>
      <p className="mt-3 text-sm leading-7 text-stone-600">Your free account is ready. You can update your profile and contact support. Property and savings services will appear here once our team verifies your details and assigns them to you.</p>
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
        <Link className="inline-flex min-h-11 items-center rounded-lg bg-ink px-4 text-white" href="/dashboard/client/support">Contact support</Link>
        <Link className="inline-flex min-h-11 items-center text-orange-700 underline" href="/dashboard/client/profile">View profile</Link>
      </div>
    </section>
  </>;
  const assignments = await serviceAssignments(client.id);
  return <><h1 className="text-4xl">Your client account</h1><p className="mt-3 break-all text-sm">Client ID <strong className="select-all font-mono">{client.id}</strong></p><p className="mt-3 text-sm leading-7 text-stone-600">Welcome, {client.fullName}. Review your services, updates and next steps.</p><section aria-label="Your services" className="mb-12 mt-7 grid gap-5 md:grid-cols-2">{await Promise.all(assignments.map(async (assignment) => {
    const enabled = assignment.status === "enabled";
    const view = enabled && assignment.service !== "agro_real_estate" ? await clientSavingsView(client.id, assignment.service) : null;
    const latest = view?.accounts.find(({account}) => account.accountStatus === "active") || view?.accounts.at(-1);
    const recent = latest?.statement.filter((entry) => entry.direction === "credit").at(-1);
    const pending = latest?.payments.some((payment) => payment.status === "pending" || payment.status === "exception");
    return <article key={assignment.id} className="min-w-0 rounded-card border border-ink/10 bg-white p-6"><h2 className="text-2xl">{serviceLabels[assignment.service]}</h2><p className="mt-3 text-sm font-semibold capitalize text-agriculture">{!enabled ? `Access ${assignment.status}` : assignment.service === "agro_real_estate" ? "Service available" : !latest ? "Service available · Enrollment required" : latest.account.accountStatus === "active" ? latest.funded ? latest.account.package ? "Paid in full · Awaiting fulfillment" : "Savings target reached" : "Active plan" : latest.account.accountStatus.replaceAll("_", " ") === "not active" ? `Enrollment ${latest.account.enrollmentStatus.replaceAll("_", " ")}` : latest.account.accountStatus}</p>
      {latest ? <>
        <p className="mt-3 text-sm">{latest.account.package?.name || latest.account.plan.name}</p>
        {latest.account.package?.schedule ? (
          <div className="mt-3 text-sm text-stone-600">
            <PackageContributions rates={latest.schedule.rates ?? null} frequency={latest.account.plan.frequency === "daily" ? "daily" : "monthly"}
              percent={latest.totals.percent ?? 0} started={latest.totals.confirmedKobo > 0} enrolled />
            <p className="mt-1">Ends {latest.account.package.schedule.endDate}</p>
          </div>
        ) : <p className="mt-2 text-sm text-stone-600">Confirmed contributions: {savingsMoney(latest.totals.confirmedKobo)}{latest.totals.percent !== null ? ` · ${latest.totals.percent === 0 && latest.totals.confirmedKobo > 0 ? "<1" : latest.totals.percent}% of target` : ""}</p>}
        {latest.packageClosed ? <p className="mt-2 text-sm">Contribution period closed</p> : latest.schedule.nextDue ? <p className="mt-2 text-sm">{latest.schedule.due ? "Contribution due" : "Next contribution"}: {latest.schedule.nextDue}{latest.schedule.overdueCount ? ` · ${latest.schedule.overdueCount} overdue` : ""}</p> : null}
        {pending && <p className="mt-2 text-sm text-orange-800">Payment awaiting provider confirmation.</p>}
        {["started", "information_pending"].includes(latest.account.enrollmentStatus) && <p className="mt-2 text-sm text-orange-800">Action required: review and accept your agreement.</p>}
        {recent && <p className="mt-2 text-xs text-stone-500">Latest confirmed contribution: {savingsMoney(recent.amountKobo)} · {recent.createdAt.slice(0, 10)}</p>}
      </> : <p className="mt-3 text-sm leading-7 text-stone-600">{assignment.service === "agro_real_estate" ? "Property, investment, processes and recorded withdrawal history." : "Your plan will appear after enrollment and staff approval."}</p>}
      <p className="mt-3 text-xs text-stone-500">Updated {(latest?.account.updatedAt || assignment.updatedAt).slice(0, 10)}</p>{enabled ? <Link href={`/dashboard/client/${servicePaths[assignment.service]}`} className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-orange-700">Open {serviceLabels[assignment.service]}</Link> : null}
      {latest?.account.accountStatus === "active" && !latest.funded && (!latest.packageClosed || pending) && (
        <div className="mt-2">
          <Link href={"/dashboard/client/" + servicePaths[assignment.service] + "#contribute"}
            className="inline-flex min-h-11 items-center rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">
            {pending ? "Check payment status" : view?.bankTransferAvailable ? "Pay by bank transfer · Test" :
              view?.testPaymentsAvailable ? "Make a contribution · Test" : "View payment options"}
          </Link>
        </div>
      )}
    </article>;
  }))}{!assignments.length ? <p className="text-sm leading-7 text-stone-600">No services have been assigned yet. Contact De Jadon Group for assistance.</p> : null}</section>{assignments.some((item) => item.service === "agro_real_estate" && item.status === "enabled") ? <ClientOverview client={client} embedded /> : null}</>;
}
