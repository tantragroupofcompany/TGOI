import Link from "next/link";
import { getDb, type DbRow } from "@/lib/db";
import { pageHasModulePermission } from "@/lib/auth/guards";
import PortalForm from "@/components/PortalForm";
import { Field } from "@/components/Fields";
import {
  modes,
  sections,
  statuses,
  jobFields,
  type Mode,
} from "@/lib/portal/fields";
export const dynamic = "force-dynamic";
export default async function Operations({
  searchParams,
}: {
  searchParams: Promise<{
    mode?: string;
    page?: string;
    section?: string;
    drafts?: string;
    q?: string;
  }>;
}) {
  const q = await searchParams,
    mode = modes.includes(q.mode as Mode) ? (q.mode as Mode) : "Content",
    page = Math.min(100000, Math.max(0, Number.parseInt(q.page || "0") || 0));
  if (
    !(await pageHasModulePermission(
      mode === "Content"
        ? "WEBSITE_MANAGEMENT"
        : mode === "Enquiries"
          ? "CONTACT_MANAGEMENT"
          : "EMPLOYMENT_MANAGEMENT",
    ))
  )
    return <p>Access denied.</p>;
  const sql = {
    Content: "SELECT * FROM editorial",
    Vacancies: "SELECT * FROM jobs WHERE archived=0",
    Applications:
      "SELECT a.id,a.name,a.email,a.mobile,a.qualification,a.experience,a.cover,a.status,a.created_at AS created_at,j.title FROM applications a JOIN jobs j ON a.job_id=j.id",
    Enquiries: "SELECT * FROM enquiries",
  }[mode];
  const where: string[] = [],
    args: string[] = [];
  const section =
    mode === "Content" && sections.includes(q.section || "") ? q.section : "";
  if (section) {
    where.push("section=?");
    args.push(section);
  }
  if (mode === "Content" && q.drafts === "1") where.push("published=0");
  const term = (q.q || "").trim().slice(0, 100);
  if (term) {
    const col =
      mode === "Applications"
        ? "a.name"
        : mode === "Enquiries"
          ? "subject"
          : "title";
    where.push("LOWER(" + col + ") LIKE ?");
    args.push("%" + term.toLowerCase() + "%");
  }
  const suffix = where.length
    ? (mode === "Vacancies" ? " AND " : " WHERE ") + where.join(" AND ")
    : "";
  const paging =
    "?" +
    new URLSearchParams({
      mode,
      section: section || "",
      drafts: q.drafts === "1" ? "1" : "",
      q: term,
    }).toString() +
    "&page=";
  const rows = (await getDb()
    .prepare(sql + suffix + " ORDER BY created_at DESC LIMIT 21 OFFSET ?")
    .all(...args, page * 20)) as DbRow[];
  const edit = (r: DbRow) => (
    <PortalForm admin button="Save changes">
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="id" value={String(r.id || "")} />
      {mode === "Content" ? (
        <>
          <label>
            Section
            <select
              name="section"
              defaultValue={String(r.section || section || "Introduction")}
            >
              {sections.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <Field name="title" label="Title" value={String(r.title || "")} />
          <Field
            name="body"
            type="textarea"
            label="Content (## heading, **bold**)"
            value={String(r.body || "")}
          />
          <Field
            name="image"
            label="Uploaded image path (optional)"
            optional
            value={String(r.image || "")}
          />
        </>
      ) : mode === "Vacancies" ? (
        <>
          {Object.entries(jobFields).map(([k, label]) => (
            <Field
              key={k}
              name={k}
              label={label}
              type={
                ["description", "responsibilities"].includes(k)
                  ? "textarea"
                  : "text"
              }
              value={String(r[k] || "")}
              optional={k === "salary"}
            />
          ))}
          {!!r.id && (
            <label>
              <span>
                <input type="checkbox" name="archive" /> Archive vacancy and
                close applications
              </span>
            </label>
          )}
        </>
      ) : (
        <>
          <dl>
            {Object.entries(r)
              .filter(
                ([k]) =>
                  !["id", "status", "created_at", "updated_at"].includes(k),
              )
              .map(([k, v]) => (
                <div key={k}>
                  <dt className="font-bold capitalize">{k}</dt>
                  <dd>{String(v || "—")}</dd>
                </div>
              ))}
          </dl>
          {mode === "Applications" && (
            <a href={"/api/corporate/resumes/" + r.id}>Download resume</a>
          )}
          <label>
            Status
            <select name="status" defaultValue={String(r.status)}>
              {(mode === "Applications"
                ? statuses
                : ["New", "In progress", "Closed"]
              ).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </>
      )}
      {(mode === "Vacancies" || mode === "Content") && (
        <label>
          <span>
            <input
              type="checkbox"
              name="published"
              defaultChecked={!!r.published}
            />{" "}
            Publish on public website
          </span>
        </label>
      )}
    </PortalForm>
  );
  return (
    <section className="paper p-6 rounded-lg">
      <h1 className="text-3xl font-semibold">
        {section || (q.drafts === "1" ? "Content approval" : mode)}
      </h1>
      <form method="get" className="flex flex-wrap gap-2">
        <input type="hidden" name="mode" value={mode} />
        <input type="hidden" name="section" value={section || ""} />
        <input type="hidden" name="drafts" value={q.drafts || ""} />
        <input
          aria-label="Search records"
          name="q"
          defaultValue={term}
          maxLength={100}
          placeholder="Search records"
        />
        <button>Search</button>
      </form>
      <nav className="flex flex-wrap gap-4 my-6">
        {modes.map((m) => (
          <Link key={m} href={"?mode=" + m}>
            {m}
          </Link>
        ))}
      </nav>
      {["Content", "Vacancies"].includes(mode) && (
        <details>
          <summary>Create record</summary>
          {edit({})}
        </details>
      )}
      {!rows.length && <p>No records to display.</p>}
      {rows.slice(0, 20).map((r) => (
        <details className="border-t py-4" key={r.id}>
          <summary>
            {r.title || r.subject || r.name} ·{" "}
            {r.status || (r.published ? "Published" : "Draft")}
          </summary>
          {edit(r)}
        </details>
      ))}
      <div className="flex gap-4">
        {page > 0 && <Link href={paging + (page - 1)}>Previous</Link>}
        {rows.length > 20 && <Link href={paging + (page + 1)}>Next</Link>}
      </div>
    </section>
  );
}
