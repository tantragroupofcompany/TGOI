import type { CorporateModule } from "@/lib/auth/permissions";

export interface CorporateNavItem {
  label: string;
  href: string;
  /** Permission module this item requires; null means authenticated-only. */
  module: CorporateModule | null;
}

/** Sidebar navigation for the protected corporate dashboard. */
export const corporateNavItems: CorporateNavItem[] = [
  {
    label: "Corporate users",
    href: "/corporate/dashboard/users",
    module: "SETTINGS",
  },
  { label: "Overview", href: "/corporate/dashboard", module: null },
  {
    label: "Leadership",
    href: "/corporate/dashboard/leadership",
    module: "LEADERSHIP_MANAGEMENT",
  },
  {
    label: "Company & business divisions",
    href: "/corporate/dashboard/companies",
    module: "COMPANY_MANAGEMENT",
  },
  {
    label: "Company approvals",
    href: "/corporate/dashboard/companies?view=approvals",
    module: "COMPANY_MANAGEMENT",
  },
  {
    label: "Contact",
    href: "/corporate/dashboard/contact",
    module: "CONTACT_MANAGEMENT",
  },
  {
    label: "Branding",
    href: "/corporate/dashboard/branding",
    module: "BRANDING_MANAGEMENT",
  },
  {
    label: "Home page",
    href: "/corporate/dashboard/operations?mode=Content&section=Home",
    module: "WEBSITE_MANAGEMENT",
  },
  {
    label: "Introduction",
    href: "/corporate/dashboard/operations?mode=Content&section=Introduction",
    module: "WEBSITE_MANAGEMENT",
  },
  {
    label: "About",
    href: "/corporate/dashboard/operations?mode=Content&section=About",
    module: "WEBSITE_MANAGEMENT",
  },
  {
    label: "Content approval",
    href: "/corporate/dashboard/operations?mode=Content&drafts=1",
    module: "WEBSITE_MANAGEMENT",
  },
  {
    label: "Employment",
    href: "/corporate/dashboard/operations?mode=Vacancies",
    module: "EMPLOYMENT_MANAGEMENT",
  },
  {
    label: "Applications",
    href: "/corporate/dashboard/operations?mode=Applications",
    module: "EMPLOYMENT_MANAGEMENT",
  },
  {
    label: "Enquiries",
    href: "/corporate/dashboard/operations?mode=Enquiries",
    module: "CONTACT_MANAGEMENT",
  },
  {
    label: "Website Links",
    href: "/corporate/dashboard/websites",
    module: "WEBSITE_MANAGEMENT",
  },
  {
    label: "Media library",
    href: "/corporate/dashboard/media",
    module: "COMPANY_MANAGEMENT",
  },
  {
    label: "Security settings",
    href: "/corporate/dashboard/security",
    module: "SETTINGS",
  },
  {
    label: "Settings",
    href: "/corporate/dashboard/settings",
    module: "SETTINGS",
  },
  {
    label: "Activity Logs",
    href: "/corporate/dashboard/logs",
    module: "ACTIVITY_LOGS",
  },
];
