/**
 * TGOI — Contact public data (Phase 2).
 *
 * Public contact details for the /contact page and home contact preview.
 * Values marked with brackets are clearly-identified placeholders to be
 * replaced with verified corporate details before launch — nothing here
 * invents real phone numbers, email addresses, or physical addresses.
 *
 * This structure is designed to migrate to a database in Phases 4–5.
 */

export type ContactChannel = {
  id: string;
  label: string;
  value: string;
  /** Optional href (mailto:, tel:, or external link). */
  href?: string;
  /** Short descriptor shown under the value. */
  note?: string;
};

export const contact = {
  title: "CONTACT US",
  subtitle: "Get in touch with TANTRA GROUP OF INDUSTRIES.",
  email: "TANTRAGROUPOFINDUSTIRES@YAHOO.COM",
  phone: "9099985145",
  address:
    "147, NAVA PARA BAPASITARAM MADHULI PSE, BODIYA, GUJARAT, INDIA - 382245",
  website: "https://www.tantragroupofindustries.online",
  note: "",
  notice:
    "Public visitors may view company contact information only. Internal or corporate contacts are never made public, and there is no public editing of this information.",
  officeHours: "",
};

export function contactPhoneHref(phone: string): string {
  const digits = phone.replace(/[\s()-]/g, "");
  // Keep the approved display number; the published Indian number can also be dialed abroad.
  return `tel:${digits === contact.phone ? "+91" + digits : digits}`;
}

/** Structured contact cards for the /contact page. */
export const channels: ContactChannel[] = [
  {
    id: "email",
    label: "Email",
    value: contact.email,
    href: `mailto:${contact.email}`,
    note: "General enquiries",
  },
  {
    id: "phone",
    label: "Phone",
    value: contact.phone,
    href: contactPhoneHref(contact.phone),
    note: "Office hours",
  },
  {
    id: "address",
    label: "Office Address",
    value: contact.address,
    note: "Registered office",
  },
  {
    id: "website",
    label: "Website",
    value: contact.website,
    href: contact.website,
    note: "Official portal",
  },
];
