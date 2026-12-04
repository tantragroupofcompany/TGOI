import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { recordActivity } from "@/lib/security/activity-log";
import CorporateHeader from "@/components/corporate/CorporateHeader";
import { effectivePermission } from "@/lib/auth/guards";
import { corporateNavItems } from "@/data/corporate-navigation";
import CorporateSidebar from "@/components/corporate/CorporateSidebar";

export const metadata: Metadata = {
  title: {
    default: "Corporate Management System | Tantra Group of Industries",
    template: "%s | TGOI Corporate",
  },
  robots: {
    index: false,
    follow: false,
  },
};

/**
 * Protected Corporate Dashboard layout.
 *
 * This is the AUTHORITATIVE access-control layer for every dashboard route.
 * Even though middleware performs a first-line cookie check, this server
 * layout validates the session in the store (expiry, validity) and redirects
 * unauthenticated/expired sessions to /corporate/login. No protected data is
 * rendered before authentication succeeds.
 */
export default async function CorporateDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session) {
    await recordActivity("UNAUTHORIZED_ACCESS", null);
    redirect("/corporate/login");
  }

  const items = (
    await Promise.all(
      corporateNavItems.map(async (i) =>
        !i.module || (await effectivePermission(session.role, i.module))
          ? i
          : null,
      ),
    )
  ).filter((i) => i !== null);
  return (
    <div className="corporate-shell min-h-screen bg-slate-100 text-slate-900">
      <CorporateHeader session={session} />
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:flex-row lg:px-8">
        <aside className="rounded-lg bg-night-900 p-3 text-white lg:w-64 lg:shrink-0">
          <CorporateSidebar
            name={session.name}
            role={session.role}
            items={items}
          />
        </aside>
        <div className="corporate-workspace min-w-0 flex-1 rounded-xl bg-white p-5">
          {children}
        </div>
      </div>
    </div>
  );
}
