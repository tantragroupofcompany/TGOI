import { publicMetadata } from "@/data/site-meta";
import { contactPhoneHref } from "@/data/contact";
import { PublicPage } from "@/components/PublicPage";
import PortalForm from "@/components/PortalForm";
import { Field, Identity } from "@/components/Fields";
import { getPublicSite } from "@/lib/content/site";
import { enquiryTypes } from "@/lib/portal/fields";
export const dynamic = "force-dynamic";
export const metadata = publicMetadata(
  "/contact",
  "Contact",
  "Contact the group for business, partnership and general enquiries.",
);
export default async function Contact() {
  const {
    content: { contact: c },
    backendAvailable,
  } = await getPublicSite();
  return (
    <PublicPage label="06 / Contact" title="Contact the group">
      <p>Send a business or general enquiry to the corporate team.</p>
      <div className="contact-grid">
        {[
          [
            "Official email",
            c.email,
            "mailto:" + c.email,
            "M3 5h18v14H3z M3 6l9 7 9-7",
          ],
          [
            "Official phone",
            c.phone,
            contactPhoneHref(c.phone),
            "M6 3h3l2 5-2 2a14 14 0 0 0 5 5l2-2 5 2v3c0 2-2 3-4 2A23 23 0 0 1 4 7C3 5 4 3 6 3z",
          ],
          [
            "WhatsApp contact",
            c.phone,
            "https://wa.me/" + contactPhoneHref(c.phone).replace(/\D/g, ""),
            "M21 11a9 9 0 0 1-13 8l-5 2 1-5a9 9 0 1 1 17-5z M8 11h8",
          ],
          [
            "Registered office",
            c.address,
            "",
            "M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0z M14 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0z",
          ],
          [
            "Official website",
            c.website?.replace(/^https?:\/\//, ""),
            c.website,
            "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z M3 12h18 M12 3q7 9 0 18-7-9 0-18z",
          ],
          [
            "Google Maps",
            c.address && "Get directions",
            "https://www.google.com/maps/dir/?api=1&destination=" +
              encodeURIComponent(c.address),
            "M12 2l10 10-10 10L2 12z M8 15v-4h8m-3-3 3 3-3 3",
          ],
        ]
          .filter(([, value]) => value)
          .map(([label, value, href, icon]) => (
            <article key={label}>
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
                strokeLinecap="round"
              >
                <path d={icon} />
              </svg>
              <h2>{label}</h2>
              {href ? <a href={href}>{value}</a> : <address>{value}</address>}
            </article>
          ))}
      </div>
      {c.officeHours && <p>{c.officeHours}</p>}
      {Object.entries(c.social)
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <p key={k}>
            <a href={v}>{k}</a>
          </p>
        ))}
      {c.notice && <p>{c.notice}</p>}
      {c.note && <p>{c.note}</p>}
      {backendAvailable ? (
        <>
          <h2>Send an enquiry</h2>
          <PortalForm button="Send enquiry">
            <Identity />
            <Field name="subject" label="Subject" />
            <label>
              Enquiry type
              <select name="type">
                {enquiryTypes.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <Field name="message" label="Message" type="textarea" />
          </PortalForm>
        </>
      ) : (
        <p>Online enquiries are unavailable. Please call or email the group.</p>
      )}
    </PublicPage>
  );
}
