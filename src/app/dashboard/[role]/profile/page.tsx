import { withPartnerData } from "@/lib/database";
import { visibleClientDetails } from "@/lib/client-services";
import { notFound, redirect } from "next/navigation";
import { ClientDashboardLayout } from "@/components/client-dashboard-layout";
import { ClientProfileEditor } from "@/components/client-profile-editor";
import { PartnerDashboardLayout } from "@/components/partner-dashboard-layout";
import { PartnerProfile } from "@/components/partner-profile";
import { getCurrentClient } from "@/lib/client-auth";
import { getCurrentPartnerView } from "@/lib/partner-api";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ role: string }> }) {
  return { title: ((await params).role === "client" ? "Client" : "Partner") + " profile" };
}

export default async function ProfilePage({ params: paramsPromise }: { params: Promise<{ role: string }> }) {
  const params = await paramsPromise;
  if (params.role === "client") {
    const client = await getCurrentClient();
    if (!client) redirect("/login?role=client&next=/dashboard/client/profile");
    return <ClientDashboardLayout page="profile"><ClientProfileEditor client={await visibleClientDetails(client)} /></ClientDashboardLayout>;
  }
  if (params.role !== "partner") notFound();
  const view = await withPartnerData(() => getCurrentPartnerView());
  if (!view?.active) redirect("/login?role=partner&next=/dashboard/partner/profile");
  return <PartnerDashboardLayout page="profile"><PartnerProfile initialPartner={view.partner} /></PartnerDashboardLayout>;
}
