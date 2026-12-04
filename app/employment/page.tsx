import { publicMetadata } from "@/data/site-meta";
import { backendEnabled } from "@/lib/backend-mode";
import { PublicPage } from "@/components/PublicPage";
import PortalForm from "@/components/PortalForm";
import { Field, Identity } from "@/components/Fields";
import { getDb, type DbRow } from "@/lib/db";
import { jobFields } from "@/lib/portal/fields";
export const dynamic = "force-dynamic";
export const metadata = publicMetadata(
  "/employment",
  "Employment",
  "Find information about careers and vacancies with the group.",
);
export default async function Employment() {
  const enabled = backendEnabled();
  const jobs = enabled
    ? ((await getDb()
        .prepare(
          "SELECT * FROM jobs WHERE published=1 AND archived=0 ORDER BY created_at DESC",
        )
        .all()) as DbRow[])
    : [];
  return (
    <PublicPage label="04 / Employment" title="Careers with the group">
      <p>Explore opportunities across our business divisions.</p>
      <h2>Current openings</h2>
      {!enabled && (
        <p>
          Vacancy listings and online applications are currently unavailable.
        </p>
      )}
      {enabled && !jobs.length && (
        <p>
          There are no open positions at present. Please check back for new
          vacancies.
        </p>
      )}
      {jobs.map((j) => (
        <article key={j.id}>
          <h3 className="text-2xl">{j.title}</h3>
          {Object.entries(jobFields)
            .filter(([k]) => k !== "title" && j[k])
            .map(([k, label]) => (
              <p key={k}>
                <strong>{k === "salary" ? "Salary" : label}: </strong>
                {j[k]}
              </p>
            ))}
          <details>
            <summary className="cta mt-4">Apply now</summary>
            <PortalForm button="Submit application">
              <input type="hidden" name="kind" value="application" />
              <input type="hidden" name="job" value={String(j.id)} />
              <p>Position: {j.title}</p>
              <Identity />
              <Field name="qualification" label="Qualification" />
              <Field name="experience" label="Experience" />
              <Field
                name="cover"
                label="Cover letter"
                type="textarea"
                optional
              />
              <label>
                Resume (.txt, UTF-8, up to 200 KB)
                <input
                  type="file"
                  accept=".txt,text/plain"
                  name="resume"
                  required
                />
              </label>
              <label>
                <span>
                  <input type="checkbox" name="consent" required /> I consent to
                  processing my details for recruitment.
                </span>
              </label>
            </PortalForm>
          </details>
        </article>
      ))}
    </PublicPage>
  );
}
