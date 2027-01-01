import { publicSiteOnly } from "@/lib/launch";
import { AccountShell } from "@/components/account-shell";
import type { ReactNode } from "react";
import { PartnerSignOut } from "@/components/partner-sign-out";

export function PartnerDashboardLayout({ page, children }: { page: "overview" | "profile" | "support"; children: ReactNode }) {
  const navigation = [
    { href: "/dashboard/partner", label: "Overview", page: "overview" },
    { href: publicSiteOnly ? "/contact" : "/dashboard/partner/support", label: "Support", page: "support" },
    { href: "/dashboard/partner/profile", label: "Profile & referral", page: "profile" }
  ];
  const sections = [
    { id: "membership", label: "Tier & benefits" },
    { id: "upgrades", label: "Upgrade tier" },
    { id: "payments", label: "Registration & payments" },
    { id: "network", label: "Your network" },
    { id: "finances", label: "Finances" },
    { id: "resources", label: "Resources" }
  ];
  return (
    <AccountShell
      role="partner"
      page={page}
      navigation={navigation}
      sectionLabel="Partner sections"
      sections={sections.map(({ id, label }) => ({ label, href: "/dashboard/partner#" + id }))}
      signOut={<PartnerSignOut />}
    >
      {children}
    </AccountShell>
  );
}
