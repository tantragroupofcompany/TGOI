import { ApiError } from "@/lib/api/errors";
import "server-only";
import { randomUUID } from "node:crypto";
import { transaction, getDb, type DbRow } from "@/lib/db";
import type {
  LeadershipRecord,
  CompanyRecord,
  CompanyInput,
} from "@/lib/content/types";
import { validateLeadership, validateCompany } from "@/lib/content/validators";
import {
  recordActivity,
  type ActivityAction,
} from "@/lib/security/activity-log";

/** Who is performing the write (for the activity log). */
export interface Actor {
  userId: string;
  name: string;
  role: string;
}

async function log(
  action: ActivityAction,
  actor: Actor,
  module: string,
  target?: string,
): Promise<void> {
  await recordActivity(action, actor.userId, {
    userName: actor.name,
    role: actor.role,
    module,
    target,
    status: "success",
  });
}

function now(): number {
  return Date.now();
}

/* ------------------------------------------------------------------------ */
/* Leadership                                                               */
/* ------------------------------------------------------------------------ */

function mapLeadershipRow(row: DbRow): LeadershipRecord {
  return {
    id: String(row.id),
    roleKey: String(row.role_key) as LeadershipRecord["roleKey"],
    roleLabel: String(row.role_label ?? ""),
    fullName: String(row.full_name ?? ""),
    photo: row.photo ? String(row.photo) : null,
    photoAlt: String(row.photo_alt ?? ""),
    shortIntro: String(row.short_intro ?? ""),
    biography: String(row.biography ?? ""),
    insightHeading: String(row.insight_heading ?? ""),
    insightStatement: String(row.insight_statement ?? ""),
    messageHeading: String(row.message_heading ?? ""),
    message: String(row.message ?? ""),
    displayOrder: Number(row.display_order ?? 0),
    isActive: Number(row.is_active ?? 1) === 1,
    createdAt: Number(row.created_at ?? 0),
    updatedAt: Number(row.updated_at ?? 0),
  };
}

export async function listLeadership(): Promise<LeadershipRecord[]> {
  const handle = getDb();
  const rows = (await handle
    .prepare(
      "SELECT * FROM leadership_members ORDER BY display_order ASC, full_name ASC",
    )
    .all()) as DbRow[];
  return rows.map(mapLeadershipRow);
}

export async function getLeadership(
  id: string,
): Promise<LeadershipRecord | null> {
  const handle = getDb();
  const row = (await handle
    .prepare("SELECT * FROM leadership_members WHERE id = ?")
    .get(id)) as DbRow | undefined;
  return row ? mapLeadershipRow(row) : null;
}

export async function createLeadership(
  input: unknown,
  actor: Actor,
): Promise<LeadershipRecord> {
  const validated = validateLeadership(input);
  if (!validated.ok) throw new ApiError(400, validated.error);
  const d = validated.data;

  const handle = getDb();
  const id = randomUUID();
  const ts = now();
  await handle
    .prepare(
      `INSERT INTO leadership_members
        (id, role_key, role_label, full_name, photo, photo_alt, short_intro, biography,
         insight_heading, insight_statement, message_heading, message, display_order, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      d.roleKey,
      d.roleLabel,
      d.fullName,
      d.photo || null,
      d.photoAlt,
      d.shortIntro,
      d.biography,
      d.insightHeading,
      d.insightStatement,
      d.messageHeading,
      d.message,
      d.displayOrder,
      d.isActive ? 1 : 0,
      ts,
      ts,
    );
  const created = await getLeadership(id);
  if (!created) throw new Error("Failed to create leadership member.");
  await log(
    "LEADERSHIP_CREATED",
    actor,
    "LEADERSHIP_MANAGEMENT",
    created.fullName,
  );
  return created;
}

export async function updateLeadership(
  id: string,
  input: unknown,
  actor: Actor,
): Promise<LeadershipRecord | null> {
  const validated = validateLeadership(input);
  if (!validated.ok) throw new ApiError(400, validated.error);
  const d = validated.data;

  const handle = getDb();
  const existing = (await handle
    .prepare("SELECT * FROM leadership_members WHERE id = ?")
    .get(id)) as DbRow | undefined;
  if (!existing) return null;

  await handle
    .prepare(
      `UPDATE leadership_members SET
        role_key = ?, role_label = ?, full_name = ?, photo = ?, photo_alt = ?, short_intro = ?,
        biography = ?, insight_heading = ?, insight_statement = ?, message_heading = ?,
        message = ?, display_order = ?, is_active = ?, updated_at = ?
       WHERE id = ?`,
    )
    .run(
      d.roleKey,
      d.roleLabel,
      d.fullName,
      d.photo || null,
      d.photoAlt,
      d.shortIntro,
      d.biography,
      d.insightHeading,
      d.insightStatement,
      d.messageHeading,
      d.message,
      d.displayOrder,
      d.isActive ? 1 : 0,
      now(),
      id,
    );
  const updated = await getLeadership(id);
  await log(
    "LEADERSHIP_UPDATED",
    actor,
    "LEADERSHIP_MANAGEMENT",
    updated?.fullName ?? id,
  );
  return updated;
}

export async function deleteLeadership(
  id: string,
  actor: Actor,
): Promise<boolean> {
  const handle = getDb();
  const existing = (await handle
    .prepare("SELECT * FROM leadership_members WHERE id = ?")
    .get(id)) as DbRow | undefined;
  if (!existing) return false;
  await handle.prepare("DELETE FROM leadership_members WHERE id = ?").run(id);
  await log(
    "LEADERSHIP_DELETED",
    actor,
    "LEADERSHIP_MANAGEMENT",
    String(existing.full_name),
  );
  return true;
}
/* ------------------------------------------------------------------------ */
/* Companies                                                                */
/* ------------------------------------------------------------------------ */

function mapCompanyRow(row: DbRow): CompanyRecord {
  return {
    id: String(row.id),
    systemProtected:
      String(row.id).toLowerCase() === "shoptantra" ||
      String(row.name).trim().toLowerCase() === "shoptantra",
    legalName: String(row.legal_name ?? ""),
    contactEmail: String(row.contact_email ?? ""),
    contactNumber: String(row.contact_number ?? ""),
    address: String(row.address ?? ""),
    registration: String(row.registration ?? ""),
    archived: Number(row.archived) === 1,
    archiveReason: String(row.archive_reason || ""),
    revision: String(row.revision || ""),
    approved: Number(row.approved) === 1,
    proposal: row.proposal
      ? (JSON.parse(String(row.proposal)) as CompanyInput)
      : null,
    name: String(row.name ?? ""),
    image: String(row.image || ""),
    logo: String(row.logo ?? ""),
    shortDescription: String(row.short_description ?? ""),
    fullDescription: String(row.full_description ?? ""),
    category: String(row.category ?? ""),
    website: String(row.website ?? ""),
    status: String(row.status ?? "LIVE") as CompanyRecord["status"],
    founded: row.founded ? String(row.founded) : null,
    displayOrder: Number(row.display_order ?? 0),
    featured: Number(row.featured ?? 0) === 1,
    isActive: Number(row.is_active ?? 1) === 1,
    createdAt: Number(row.created_at ?? 0),
    updatedAt: Number(row.updated_at ?? 0),
  };
}

export async function listCompanies(): Promise<CompanyRecord[]> {
  const handle = getDb();
  const rows = (await handle
    .prepare("SELECT * FROM companies ORDER BY display_order ASC, name ASC")
    .all()) as DbRow[];
  return rows.map(mapCompanyRow);
}

export async function getCompany(id: string): Promise<CompanyRecord | null> {
  const handle = getDb();
  const row = (await handle
    .prepare("SELECT * FROM companies WHERE id = ?")
    .get(id)) as DbRow | undefined;
  return row ? mapCompanyRow(row) : null;
}

function loggedCompanyWrite<T>(
  actor: Actor,
  action: string,
  id: string,
  operation: () => Promise<T>,
  note: string | null = null,
): Promise<T> {
  const db = getDb();
  return transaction(async () => {
    const result = await operation();
    await db
      .prepare(
        "INSERT INTO activity_logs(id,timestamp,action,user_id,user_name,role,module,target,status,meta) VALUES(?,?,?,?,?,?,?,?,?,?)",
      )
      .run(
        randomUUID(),
        Date.now(),
        action,
        actor.userId,
        actor.name,
        actor.role,
        "COMPANY_MANAGEMENT",
        id,
        "success",
        note,
      );
    return result;
  });
}

const canApprove = (actor: Actor) =>
  ["FOUNDER", "CHAIRMAN"].includes(actor.role);
function requireExecutive(actor: Actor) {
  if (!canApprove(actor) && actor.role !== "CEO_MD")
    throw new ApiError(403, "Executive access required.");
}
function validateProfile(input: unknown, existing?: CompanyRecord) {
  const v = validateCompany(input);
  if (!v.ok) throw new ApiError(400, v.error);
  if (
    existing &&
    (existing.id.toLowerCase() === "shoptantra" ||
      existing.name.trim().toLowerCase() === "shoptantra")
  ) {
    if (
      v.data.name !== existing.name ||
      !v.data.isActive ||
      v.data.status === "INACTIVE"
    )
      throw new ApiError(409, "ShopTantra must remain published with its protected identity.");
  } else if (v.data.name.toLowerCase() === "shoptantra")
    throw new ApiError(409, "ShopTantra already has a protected identity.");
  return v.data;
}
// Serialize the read/decision/write sequence on each adapter, including revision checks.
async function lockCompany(id: string) {
  await getDb()
    .prepare("UPDATE companies SET updated_at=updated_at WHERE id=?")
    .run(id);
  const r = await getCompany(id);
  if (r?.archived) throw new ApiError(409, "Archived companies cannot be changed.");
  return r;
}
async function propose(id: string, d: CompanyInput) {
  await getDb()
    .prepare("UPDATE companies SET proposal=?,revision=?,approved=0 WHERE id=?")
    .run(JSON.stringify(d), randomUUID(), id);
}
async function saveProfile(id: string, d: CompanyInput) {
  await getDb()
    .prepare(
      `UPDATE companies SET name=?,image=?,logo=?,short_description=?,full_description=?,category=?,website=?,status=?,founded=?,display_order=?,featured=?,is_active=?,legal_name=?,contact_email=?,contact_number=?,address=?,registration=?,updated_at=?,revision='',proposal='',approved=0 WHERE id=?`,
    )
    .run(
      d.name,
      d.image || "",
      d.logo,
      d.shortDescription,
      d.fullDescription,
      d.category,
      d.website,
      d.status,
      d.founded || null,
      d.displayOrder,
      +d.featured,
      +d.isActive,
      d.legalName,
      d.contactEmail,
      d.contactNumber,
      d.address,
      d.registration,
      now(),
      id,
    );
}
export async function createCompany(input: unknown, actor: Actor) {
  requireExecutive(actor);
  const d = validateProfile(input),
    id = randomUUID(),
    ts = now();
  return loggedCompanyWrite(actor, "COMPANY_CREATED", id, async () => {
    await getDb()
      .prepare(
        "INSERT INTO companies(id,name,is_active,created_at,updated_at) VALUES(?,?,0,?,?)",
      )
      .run(id, d.name, ts, ts);
    if (canApprove(actor)) await saveProfile(id, d);
    else await propose(id, d);
    return getCompany(id);
  });
}
export async function updateCompany(id: string, input: unknown, actor: Actor) {
  requireExecutive(actor);
  const op =
    input && typeof input === "object" && "operation" in input
      ? String(input.operation)
      : "edit";
  if (!["approve", "publish", "reject", "edit"].includes(op))
    throw new ApiError(400, "Unknown operation.");
  if (["approve", "reject"].includes(op) && !canApprove(actor))
    throw new ApiError(403, "Founder or Chairman approval required.");
  const action =
    op === "edit"
      ? canApprove(actor)
        ? "COMPANY_UPDATED"
        : "COMPANY_SUBMITTED"
      : "COMPANY_" + op.toUpperCase();
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new ApiError(400, "Company details are required.");
  return loggedCompanyWrite(actor, action, id, async () => {
    const r = await lockCompany(id);
    if (!r) throw new ApiError(400, "Company not found.");
    if (
      r.systemProtected &&
      (actor.role !== "FOUNDER" ||
        !("confirmProtected" in input) ||
        input.confirmProtected !== id)
    )
      throw new ApiError(403, "Explicit Founder confirmation required for ShopTantra.");
    if (op === "edit") {
      const data = validateProfile({ ...r, ...(input as object) }, r);
      if (canApprove(actor)) await saveProfile(id, data);
      else await propose(id, data);
    } else {
      if (
        !r.proposal ||
        r.revision !== (input as { revision?: string }).revision
      )
        throw new ApiError(409, "This proposal has changed. Reload before reviewing.");
      if (op === "approve")
        await getDb()
          .prepare("UPDATE companies SET approved=1 WHERE id=?")
          .run(id);
      if (op === "reject")
        await getDb()
          .prepare(
            "UPDATE companies SET proposal='',revision='',approved=0 WHERE id=?",
          )
          .run(id);
      if (op === "publish") {
        if (!r.approved) throw new ApiError(409, "Approval required before publication.");
        await saveProfile(id, validateProfile(r.proposal, r));
      }
    }
    return getCompany(id);
  });
}
export async function archiveCompany(id: string, reason: string, actor: Actor) {
  if (actor.role !== "FOUNDER") throw new ApiError(403, "Founder authorization required.");
  if (!reason.trim() || reason.length > 500)
    throw new ApiError(400, "Enter an archive reason (1–500 characters).");
  return loggedCompanyWrite(
    actor,
    "COMPANY_ARCHIVED",
    id,
    async () => {
      const r = await lockCompany(id);
      if (!r) throw new ApiError(400, "Company not found.");
      if (
        r.id.toLowerCase() === "shoptantra" ||
        r.name.trim().toLowerCase() === "shoptantra"
      )
        throw new ApiError(409, "ShopTantra cannot be archived.");
      await getDb()
        .prepare(
          "UPDATE companies SET archived=1,archive_reason=?,is_active=0,revision='',proposal='',approved=0,updated_at=? WHERE id=?",
        )
        .run(reason.trim(), now(), id);
      return true;
    },
    JSON.stringify({ reason: reason.trim() }),
  );
}
export async function companyHistory(id: string) {
  return getDb()
    .prepare(
      "SELECT action,timestamp,user_name FROM activity_logs WHERE module='COMPANY_MANAGEMENT' AND target=? ORDER BY timestamp DESC LIMIT 100",
    )
    .all(id);
}
