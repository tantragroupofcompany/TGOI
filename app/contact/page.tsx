import { publicMetadata } from "@/data/site-meta";
import { backendEnabled } from "@/lib/backend-mode";
import { PublicPage } from "@/components/PublicPage";
import PortalForm from "@/components/PortalForm";
import { Field, Identity } from "@/components/Fields";
import { getSiteContent } from "@/lib/content/site";
import { enquiryTypes } from "@/lib/portal/fields";
export const dynamic = "force-dynamic";
export const metadata = publicMetadata(
  "/contact",
  "Contact",
  "Contact the group for business, partnership and general enquiries.",
);
export default async function Contact() {
  const c = (await getSiteContent()).contact;
  return (
    <PublicPage label="06 / Contact" title="Contact the group">
      <p>Send a business or general enquiry to the corporate team.</p>
      {c.email && (
        <p>
          <a href={"mailto:" + c.email}>{c.email}</a>
        </p>
      )}
      {c.phone && (
        <p>
          <a href={"tel:" + c.phone.replace(/[\s()-]/g, "")}>{c.phone}</a>
        </p>
      )}
      {c.address && (
        <p>
          <a
            href={
              "https://www.google.com/maps/search/?api=1&query=" +
              encodeURIComponent(c.address)
            }
          >
            {c.address} ↗
          </a>
        </p>
      )}
      {c.officeHours && <p>{c.officeHours}</p>}
      {c.website && (
        <p>
          <a href={c.website}>Official website</a>
        </p>
      )}
      {Object.entries(c.social)
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <p key={k}>
            <a href={v}>{k}</a>
          </p>
        ))}
      {backendEnabled() ? (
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
