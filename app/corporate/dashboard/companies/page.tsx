import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/guards";
import AccessDenied from "@/components/corporate/AccessDenied";
import CompanyManager from "@/components/corporate/CompanyManager";

export const metadata: Metadata = { title: "Company Management" };

export default async function CompanyManagementPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const allowed = await requirePermission("COMPANY_MANAGEMENT");
  if ("response" in allowed) return <AccessDenied />;
  return (
    <CompanyManager
      role={allowed.session.role}
      approvals={(await searchParams).view === "approvals"}
    />
  );
}
