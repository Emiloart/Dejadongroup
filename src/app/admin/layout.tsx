import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminSignIn } from "@/components/admin-sign-in";
import { isAdminAuthenticated, isAdminConfigured } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Admin workspace", template: "%s | De Jadon Group" },
  robots: { index: false, follow: false }
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  return await isAdminAuthenticated() ? <>{children}</> : <AdminSignIn configured={await isAdminConfigured()} />;
}
