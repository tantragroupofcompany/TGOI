import Link from "next/link";
import type { Metadata } from "next";
import { pageHasModulePermission } from "@/lib/auth/guards";
import SettingsManager from "@/components/corporate/SettingsManager";
import AccessDenied from "@/components/corporate/AccessDenied";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsManagementPage() {
  const allowed = await pageHasModulePermission("SETTINGS");
  if (!allowed) return <AccessDenied />;
  return (
    <>
      <nav className="portal-panel">
        <Link className="mr-4" href="/corporate/dashboard/contact">
          Contact details
        </Link>
        <Link className="mr-4" href="/corporate/dashboard/branding">
          Branding
        </Link>
        <Link className="mr-4" href="/corporate/dashboard/operations/contact">
          Contact page
        </Link>
        <Link
          className="mr-4"
          href="/corporate/dashboard/operations/employment"
        >
          Employment page
        </Link>
      </nav>
      <SettingsManager />
    </>
  );
}
