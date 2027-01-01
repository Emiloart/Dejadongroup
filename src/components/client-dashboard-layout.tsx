import { AccountShell } from "@/components/account-shell";
import type { ReactNode } from "react";
import { ClientSignOut } from "@/components/client-sign-out";
import { getCurrentClient } from "@/lib/client-auth";
import { serviceAssignments } from "@/lib/client-services";
import { serviceLabels, servicePaths } from "@/lib/savings-types";

const sections = [{ id: "property", label: "Property" }, { id: "investment-plan", label: "Investment Plan" }, { id: "processes", label: "Processes" }, { id: "actual-date", label: "Actual Date" }, { id: "balance", label: "Balance" }, { id: "withdrawal-requests", label: "Withdrawal Requests" }];

export async function ClientDashboardLayout({ page, children }: { page: string; children: ReactNode }) {
  const client = await getCurrentClient();
  const assignments = client?.verified ? (await serviceAssignments(client.id)).filter((item) => item.status === "enabled") : [];
  const navigation = [{ href: "/dashboard/client", label: "Overview", page: "overview" }, ...assignments.map((item) => ({ href: `/dashboard/client/${servicePaths[item.service]}`, label: serviceLabels[item.service], page: item.service })), { href: "/dashboard/client/support", label: "Support", page: "support" }, { href: "/dashboard/client/profile", label: "Profile", page: "profile" }];
  const showProperty = assignments.some((item) => item.service === "agro_real_estate");
  return (
    <AccountShell
      role="client"
      page={page}
      navigation={navigation}
      sectionLabel="Agro-Real Estate"
      sections={showProperty ? sections.map(({ id, label }) => ({ label, href: "/dashboard/client/agro-real-estate#" + id })) : []}
      signOut={<ClientSignOut />}
    >
      {children}
    </AccountShell>
  );
}
