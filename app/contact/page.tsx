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
          ["Official email", c.email, "mailto:" + c.email, "✉"],
          ["Official phone", c.phone, contactPhoneHref(c.phone), "☎"],
          [
            "WhatsApp contact",
            c.phone,
            "https://wa.me/" + contactPhoneHref(c.phone).replace(/\D/g, ""),
            "↗",
          ],
          ["Registered office", c.address, "", "⌖"],
          [
            "Official website",
            c.website?.replace(/^https?:\/\//, ""),
            c.website,
            "◎",
          ],
          [
            "Google Maps",
            c.address && "Get directions",
            "https://www.google.com/maps/dir/?api=1&destination=" +
              encodeURIComponent(c.address),
            "➜",
          ],
        ]
          .filter(([, value]) => value)
          .map(([label, value, href, icon]) => (
            <article key={label}>
              <span aria-hidden="true">{icon}</span>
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
