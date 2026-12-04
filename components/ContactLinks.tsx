import { telephoneHref } from "@/data/official";

export function PhoneLink({ phone }: { phone: string }) {
  return phone ? <a href={telephoneHref(phone)}>{phone}</a> : null;
}

export function EmailLink({ email }: { email: string }) {
  return email ? <a href={`mailto:${email}`}>{email}</a> : null;
}
