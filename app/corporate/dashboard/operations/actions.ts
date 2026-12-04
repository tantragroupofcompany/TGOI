"use server";
import { executiveAccount } from "@/lib/auth/executives";
import { requirePermission } from "@/lib/auth/guards";
import type { CorporateModule } from "@/lib/auth/permissions";
import { getDb } from "@/lib/db";
import { field, jobFields, slugs, sections } from "@/lib/portal";
import { recordActivity } from "@/lib/security/activity-log";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { MODULES_FOR_ROLE } from "@/lib/auth/permissions";
async function actor(module: CorporateModule) {
  const g = await requirePermission(module);
  if ("response" in g) throw new Error("Access denied.");
  return g.session.userId;
}
async function saved(id: string, target: string) {
  await recordActivity("PORTAL_UPDATED", id, { target });
  revalidatePath("/", "layout");
}
export async function updateJob(f: FormData) {
  const user = await actor("EMPLOYMENT"),
    db = await getDb(),
    id = String(f.get("id") || randomUUID());
  if (
    f.has("published") ||
    f.get("intent") === "delete" ||
    Number(
      (await db.prepare("SELECT published FROM jobs WHERE id=?").get(id))
        ?.published,
    )
  )
    await actor("PUBLISH");
  if (f.get("intent") === "delete")
    await db.prepare("DELETE FROM jobs WHERE id=?").run(id);
  else {
    const args = jobFields.map((k) => field(f, k, 4000));
    await db
      .prepare(
        "INSERT INTO jobs (id," +
          jobFields.join(",") +
          ",published) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET " +
          [...jobFields, "published"]
            .map((k) => k + "=excluded." + k)
            .join(","),
      )
      .run(id, ...args, f.has("published") ? 1 : 0);
  }
  await saved(user, "job");
}
export async function setStatus(f: FormData) {
  const user = await actor("EMPLOYMENT"),
    status = field(f, "status");
  if (!["Received", "Shortlisted", "Rejected", "Hired"].includes(status))
    throw new Error("Invalid status");
  await (await getDb())
    .prepare("UPDATE applications SET status=? WHERE id=?")
    .run(status, field(f, "id"));
  await saved(user, "application status");
}
export async function editPage(f: FormData) {
  const user = await actor("WEBSITE_MANAGEMENT"),
    db = await getDb(),
    slug = field(f, "slug");
  if (!slugs.some((k) => k === slug)) throw new Error("Invalid page");
  const section = String(f.get("section") || "");
  if (section && !Object.hasOwn(sections[slug], section))
    throw new Error("Invalid section");
  const text = String(f.get("text") || "");
  if (
    section === "image" &&
    text &&
    !/^\/(?:uploads|api\/media)\/[a-z0-9]+-[a-f0-9]{16}\.(?:png|jpe?g|webp|gif)$/.test(
      text,
    )
  )
    throw new Error("Use a site path from Media management.");
  if (text.length > 10000) throw new Error("Text too long");
  const intent = f.get("intent");
  if (intent === "publish" || intent === "unpublish") await actor("PUBLISH");
  await db
    .prepare(
      "INSERT INTO pages VALUES (?,?,?) ON CONFLICT(slug) DO UPDATE SET draft=excluded.draft,published=CASE WHEN ? THEN excluded.published ELSE pages.published END",
    )
    .run(
      section ? slug + ":" + section : slug,
      text,
      intent === "publish" ? text : "",
      intent === "publish" || intent === "unpublish" ? 1 : 0,
    );
  await saved(user, "page:" + slug);
}
export async function updateControl(f: FormData) {
  const user = await actor("SETTINGS"),
    db = await getDb(),
    role = field(f, "role");
  if (f.get("intent") === "reset") {
    if (!["FOUNDER", "CHAIRMAN", "CEO"].includes(role))
      throw new Error("Invalid executive");
    const id = field(f, "id");
    const target = await db
      .prepare(
        "SELECT username FROM corporate_users WHERE id=? AND role=? AND is_active=1",
      )
      .get(id, role);
    if (!target || !executiveAccount(target.username, role))
      throw new Error("Invalid executive");
    await db
      .prepare(
        "INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
      )
      .run("resetApproval:" + id, String(Date.now() + 15 * 60 * 1000));
    await saved(user, "reset approved:" + role);
    return;
  }
  if (!["CHAIRMAN", "CEO", "MD"].includes(role))
    throw new Error("Protected role");
  if (f.get("intent") === "access") {
    const id = field(f, "id");
    await db
      .prepare("UPDATE corporate_users SET is_active=? WHERE id=? AND role=?")
      .run(f.has("active") ? 1 : 0, id, role);
    await db
      .prepare(
        "DELETE FROM sessions WHERE user_id=? AND EXISTS(SELECT 1 FROM corporate_users WHERE id=? AND role=?)",
      )
      .run(id, id, role);
  } else {
    const permission = field(f, "module");
    if (
      permission === "SETTINGS" ||
      !MODULES_FOR_ROLE.FOUNDER.some((m) => m === permission)
    )
      throw new Error("Invalid permission");
    await db
      .prepare(
        "INSERT INTO permissions VALUES (?,?,?) ON CONFLICT(role,module) DO UPDATE SET allowed=excluded.allowed",
      )
      .run(role, permission, f.has("allowed") ? 1 : 0);
  }
  await saved(user, "security:" + role);
}
