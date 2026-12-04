import { officialValue } from "@/data/official";
import Link from "next/link";
import MediaLibrary from "@/components/MediaLibrary";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { requirePermission, effectivePermission } from "@/lib/auth/guards";
import { MODULES_FOR_ROLE, type CorporateModule } from "@/lib/auth/permissions";
import AccessDenied from "@/components/corporate/AccessDenied";
import { sections, slugs, jobFields, jobs, type Job } from "@/lib/portal";
import { updateControl, editPage, setStatus, updateJob } from "../actions";
function JobEditor({ job }: { job?: Job }) {
  return (
    <form className="portal-form" action={updateJob}>
      {job && <input type="hidden" name="id" value={job.id} />}{" "}
      {jobFields.map((k) => (
        <label key={k}>
          {k}
          <textarea
            name={k}
            required
            maxLength={4000}
            defaultValue={job?.[k]}
          />
        </label>
      ))}
      <label>
        Published
        <input
          type="checkbox"
          name="published"
          defaultChecked={!!job?.published}
        />
      </label>
      <button>Save opening</button>
      {job && (
        <label>
          Remove opening
          <button name="intent" value="delete" formNoValidate>
            Confirm delete
          </button>
        </label>
      )}
    </form>
  );
}
export default async function Operations({
  params,
  searchParams,
}: {
  params: Promise<{ area: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { area } = await params;
  const permission: CorporateModule | undefined =
    area === "jobs" || area === "applications"
      ? "EMPLOYMENT"
      : area === "enquiries"
        ? "CONTACT_MANAGEMENT"
        : area === "users" || area === "security"
          ? "SETTINGS"
          : area === "media"
            ? "BRANDING_MANAGEMENT"
            : area === "approval"
              ? "PUBLISH"
              : slugs.some((s) => s === area)
                ? "WEBSITE_MANAGEMENT"
                : undefined;
  if (!permission) notFound();
  const g = await requirePermission(permission);
  if ("response" in g) return <AccessDenied />;
  const db = await getDb();
  if (area === "media") return <MediaLibrary />;
  if (area === "approval") {
    const pending = await db
      .prepare(
        "SELECT slug,draft FROM pages WHERE draft<>published ORDER BY slug",
      )
      .all();
    return (
      <section className="portal-panel">
        <h2>Content approval</h2>
        {!pending.length && <p>No drafts awaiting review.</p>}
        {pending.map((r) => (
          <article key={String(r.slug)}>
            <h3>{String(r.slug)}</h3>
            <p>{String(r.draft)}</p>
            <Link
              href={
                "/corporate/dashboard/operations/" +
                String(r.slug).split(":")[0]
              }
            >
              Review page
            </Link>
          </article>
        ))}
        <Link href="/corporate/dashboard/operations/announcements">
          Manage announcements
        </Link>
      </section>
    );
  }
  if (area === "jobs")
    return (
      <section className="portal-panel">
        <h2>Employment management</h2>
        <details>
          <summary>Add opening</summary>
          <JobEditor />
        </details>
        {(await jobs(false)).map((j) => (
          <details key={j.id}>
            <summary>
              {j.title} · {j.published ? "Published" : "Draft"}
            </summary>
            <JobEditor job={j} />
          </details>
        ))}
      </section>
    );
  if (area === "applications" || area === "enquiries") {
    const query = String((await searchParams).q || "")
      .toLowerCase()
      .slice(0, 100);
    const applications = area === "applications";
    const rows = applications
      ? await db
          .prepare(
            "SELECT id,position,name,email,mobile,qualification,experience,letter,status FROM applications ORDER BY created DESC",
          )
          .all()
      : await db
          .prepare(
            "SELECT id,name,email,mobile,subject,kind,message FROM enquiries ORDER BY created DESC",
          )
          .all();
    return (
      <section className="portal-panel">
        <h2>{applications ? "Job applications" : "Contact enquiries"}</h2>
        <form className="portal-form">
          <label>
            Search submissions
            <input name="q" defaultValue={query} />
          </label>
          <button>Search</button>
        </form>
        {!rows.length && <p>No submissions yet.</p>}
        {rows
          .filter((r) =>
            Object.values(r).some((v) =>
              String(v).toLowerCase().includes(query),
            ),
          )
          .map((r) => (
            <article key={String(r.id)}>
              <h3>{String(r.name)}</h3>
              {Object.entries(r)
                .filter(([k]) => !["id", "name"].includes(k))
                .map(([k, v]) => (
                  <p key={k}>
                    <strong>{k}:</strong> {String(v)}
                  </p>
                ))}
              {applications && (
                <>
                  <a href={"/api/corporate/resumes/" + r.id}>Download resume</a>
                  <form className="portal-form" action={setStatus}>
                    <input type="hidden" name="id" value={String(r.id)} />
                    <label>
                      Application status
                      <select name="status" defaultValue={String(r.status)}>
                        {["Received", "Shortlisted", "Rejected", "Hired"].map(
                          (x) => (
                            <option key={x}>{x}</option>
                          ),
                        )}
                      </select>
                    </label>
                    <button>Update status</button>
                  </form>
                </>
              )}
            </article>
          ))}
      </section>
    );
  }
  if (area === "users") {
    const users = await db
      .prepare(
        "SELECT id,name,role,is_active FROM corporate_users ORDER BY name",
      )
      .all();
    return (
      <section className="portal-panel">
        <h2>Corporate users</h2>
        {users.map((u) => (
          <article key={String(u.id)}>
            <h3>
              {officialValue(String(u.name))} · {String(u.role)}
            </h3>
            <form action={updateControl} className="portal-form">
              <input type="hidden" name="role" value={String(u.role)} />
              <input type="hidden" name="id" value={String(u.id)} />
              <button name="intent" value="reset">
                Authorize operator password reset for 15 minutes
              </button>
            </form>
            {u.role !== "FOUNDER" && (
              <form action={updateControl} className="portal-form">
                <input type="hidden" name="role" value={String(u.role)} />
                <input type="hidden" name="id" value={String(u.id)} />
                <label>
                  Active
                  <input
                    type="checkbox"
                    name="active"
                    defaultChecked={!!u.is_active}
                  />
                </label>
                <button name="intent" value="access">
                  Save access
                </button>
              </form>
            )}
          </article>
        ))}
      </section>
    );
  }
  if (area === "security")
    return (
      <section className="portal-panel">
        <h2>Role permissions</h2>
        {await Promise.all(
          (["CHAIRMAN", "CEO", "MD"] as const).map(async (role) => (
            <details key={role}>
              <summary>{role}</summary>
              {await Promise.all(
                MODULES_FOR_ROLE.FOUNDER.filter((m) => m !== "SETTINGS").map(
                  async (m) => {
                    const allowed = await effectivePermission(role, m);
                    return (
                      <form
                        key={m}
                        action={updateControl}
                        className="portal-form"
                      >
                        <input type="hidden" name="role" value={role} />
                        <input type="hidden" name="module" value={m} />
                        <label>
                          {m}
                          <input
                            name="allowed"
                            type="checkbox"
                            defaultChecked={allowed}
                          />
                        </label>
                        <button>Save permission</button>
                      </form>
                    );
                  },
                ),
              )}
            </details>
          )),
        )}
      </section>
    );
  const rows = await db
    .prepare(
      "SELECT slug,draft,published FROM pages WHERE slug=? OR slug LIKE ?",
    )
    .all(area, area + ":%");
  return (
    <section className="portal-panel">
      <h2>{area} editorial content</h2>
      {Object.entries({ "": "Page message", ...sections[area] }).map(
        ([key, label]) => {
          const page = rows.find(
            (r) => r.slug === (key ? area + ":" + key : area),
          );
          return (
            <details key={key} open={!key}>
              <summary>{label}</summary>
              <form className="portal-form" action={editPage}>
                <input name="slug" type="hidden" value={area} />
                <input name="section" type="hidden" value={key} />
                <label>
                  {label}
                  <textarea
                    name="text"
                    defaultValue={String(page?.draft || "")}
                    maxLength={10000}
                  />
                </label>
                <button name="intent" value="draft">
                  Save draft
                </button>
                <button name="intent" value="publish">
                  Approve and publish
                </button>
                <button name="intent" value="unpublish">
                  Unpublish
                </button>
              </form>
              <h3>Published version</h3>
              <p>{String(page?.published || "No custom content published.")}</p>
            </details>
          );
        },
      )}
    </section>
  );
}
