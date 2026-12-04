import type { CorporateModule } from "@/lib/auth/permissions";

export interface CorporateNavItem {
  label: string;
  href: string;
  /** Permission module this item requires; null means authenticated-only. */
  module: CorporateModule | null;
}

/** Sidebar navigation for the protected corporate dashboard. */
export const corporateNavItems: CorporateNavItem[] = [
  { label: "Overview", href: "/corporate/dashboard", module: null },
  {
    label: "Company management",
    href: "/corporate/dashboard/companies",
    module: "COMPANY_MANAGEMENT",
  },
  {
    label: "Leadership management",
    href: "/corporate/dashboard/leadership",
    module: "LEADERSHIP_MANAGEMENT",
  },
  {
    label: "Home page management",
    href: "/corporate/dashboard/operations/home",
    module: "WEBSITE_MANAGEMENT",
  },
  {
    label: "Introduction management",
    href: "/corporate/dashboard/operations/introduction",
    module: "WEBSITE_MANAGEMENT",
  },
  {
    label: "Employment management",
    href: "/corporate/dashboard/operations/jobs",
    module: "EMPLOYMENT",
  },
  {
    label: "Job applications",
    href: "/corporate/dashboard/operations/applications",
    module: "EMPLOYMENT",
  },
  {
    label: "About management",
    href: "/corporate/dashboard/operations/about",
    module: "WEBSITE_MANAGEMENT",
  },
  {
    label: "Contact enquiries",
    href: "/corporate/dashboard/operations/enquiries",
    module: "CONTACT_MANAGEMENT",
  },
  {
    label: "Business divisions",
    href: "/corporate/dashboard/websites",
    module: "WEBSITE_MANAGEMENT",
  },
  {
    label: "Media management",
    href: "/corporate/dashboard/operations/media",
    module: "BRANDING_MANAGEMENT",
  },
  {
    label: "Content approval",
    href: "/corporate/dashboard/operations/approval",
    module: "PUBLISH",
  },
  {
    label: "Corporate users",
    href: "/corporate/dashboard/operations/users",
    module: "SETTINGS",
  },
  {
    label: "Security settings",
    href: "/corporate/dashboard/operations/security",
    module: "SETTINGS",
  },
  {
    label: "Audit logs",
    href: "/corporate/dashboard/logs",
    module: "ACTIVITY_LOGS",
  },
  {
    label: "Website settings",
    href: "/corporate/dashboard/settings",
    module: "SETTINGS",
  },
];
