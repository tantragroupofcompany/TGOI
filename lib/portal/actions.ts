"use server";
import { backendEnabled } from "@/lib/backend-mode";
import { objectStorage, putObject, deleteObject } from "@/lib/storage/objects";
import { randomUUID, createHash } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { transaction, getDb } from "@/lib/db";
import { requirePermission } from "@/lib/auth/guards";
import {
  sections,
  statuses,
  enquiryTypes,
  jobFields,
  modes,
  type Mode,
} from "./fields";
class Invalid extends Error {}
function field(f: FormData, k: string, max = 300, optional = false) {
  const v = f.get(k);
  if (typeof v !== "string" || v.length > max || (!optional && !v.trim()))
    throw new Invalid("Please check the " + k.replaceAll("_", " ") + " field.");
  return v.trim();
}
function choice(v: string, options: readonly string[]) {
  if (!options.includes(v)) throw new Invalid("Invalid selection.");
  return v;
}
function error(e: unknown) {
  return {
    ok: false,
    message:
      e instanceof Invalid ? e.message : "Unable to save. Please try again.",
  };
}
export async function submitPublic(_prev: unknown, f: FormData) {
  if (!backendEnabled())
    return { ok: false, message: "Online submissions are unavailable." };
  try {
    const job = f.get("kind") === "application";
    const db = getDb(),
      now = Date.now(),
      h = await headers();
    const ip = process.env.VERCEL ? h.get("x-vercel-forwarded-for") : "local";
    const key = createHash("sha256")
      .update(String(ip) + ":" + job)
      .digest("hex");
    await db
      .prepare("DELETE FROM submission_limits WHERE start<?")
      .run(now - 900000);
    const limit = await db
      .prepare(
        "INSERT INTO submission_limits VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET count=submission_limits.count+1 RETURNING count",
      )
      .get(key, now);
    if (Number(limit?.count) > 15)
      throw new Invalid(
        "Too many submissions. Please try again in 15 minutes.",
      );
    const name = field(f, "name", 120),
      email = field(f, "email", 254),
      mobile = field(f, "mobile", 24);
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !/^\+?[\d ()-]{7,24}$/.test(mobile) ||
      mobile.replace(/\D/g, "").length < 7
    )
      throw new Invalid("Enter a valid email and mobile number.");
    if (job) {
      const id = field(f, "job");
      if (
        !(await db
          .prepare(
            "SELECT id FROM jobs WHERE id=? AND published=1 AND archived=0",
          )
          .get(id))
      )
        throw new Invalid("This position is no longer open.");
      const file = f.get("resume");
      if (
        !(file instanceof File) ||
        !file.name.toLowerCase().endsWith(".txt") ||
        file.type !== "text/plain" ||
        file.size < 10 ||
        file.size > 200000 ||
        f.get("consent") !== "on"
      )
        throw new Invalid(
          "Attach a plain text resume (up to 200 KB) and confirm consent.",
        );
      const bytes = Buffer.from(await file.arrayBuffer());
      let text;
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      } catch {
        throw new Invalid("Resume must contain UTF-8 text.");
      }
      if (
        !text.trim() ||
        Array.from(text).some(
          (c) => c.charCodeAt(0) < 32 && !"\n\r\t".includes(c),
        )
      )
        throw new Invalid("Resume contains unsupported binary content.");
      const applicationId = randomUUID(),
        remote = objectStorage(),
        key = "resumes/" + applicationId + ".txt";
      const qualification = field(f, "qualification"),
        experience = field(f, "experience"),
        cover = field(f, "cover", 5000, true);
      if (remote) await putObject(key, bytes, "text/plain");
      try {
        await transaction(async () => {
          await db
            .prepare(
              "INSERT INTO applications(id,job_id,name,email,mobile,qualification,experience,cover,resume,consent_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
            )
            .run(
              applicationId,
              id,
              name,
              email,
              mobile,
              qualification,
              experience,
              cover,
              remote ? Buffer.alloc(0) : bytes,
              now,
              now,
              now,
            );
          if (remote)
            await db
              .prepare("INSERT INTO media_assets(key,mime,bytes,created_at) VALUES(?,?,?,?)")
              .run(key, "text/plain", bytes.length, now);
        });
      } catch (e) {
        if (remote) await deleteObject(key);
        throw e;
      }
    } else {
      await db
        .prepare(
          "INSERT INTO enquiries(id,name,email,mobile,subject,kind,message,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)",
        )
        .run(
          randomUUID(),
          name,
          email,
          mobile,
          field(f, "subject", 180),
          choice(field(f, "type"), enquiryTypes),
          field(f, "message", 5000),
          now,
          now,
        );
    }
    return {
      ok: true,
      message: job
        ? "Your application has been received."
        : "Thank you. Your enquiry has been received.",
    };
  } catch (e) {
    return error(e);
  }
}
export async function manage(_prev: unknown, f: FormData) {
  if (!backendEnabled())
    return { ok: false, message: "Corporate editing is unavailable." };
  try {
    const mode = choice(field(f, "mode"), modes) as Mode;
    const guard = await requirePermission(
      mode === "Enquiries"
        ? "CONTACT_MANAGEMENT"
        : mode === "Content"
          ? "WEBSITE_MANAGEMENT"
          : "EMPLOYMENT_MANAGEMENT",
    );
    if ("response" in guard)
      throw new Invalid("You do not have permission for this action.");
    const db = getDb(),
      now = Date.now(),
      id = field(f, "id", 100, true) || randomUUID(),
      pub = f.get("published") === "on" ? 1 : 0;
    await transaction(async () => {
      if (mode === "Content") {
        const image = field(f, "image", 250, true);
        if (image && !/^\/uploads\/[\w.-]+\.(png|jpe?g|webp)$/i.test(image))
          throw new Invalid("Use a local uploaded image path.");
        await db
          .prepare(
            "INSERT INTO editorial VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET section=excluded.section,title=excluded.title,body=excluded.body,image=excluded.image,published=excluded.published,updated_at=excluded.updated_at",
          )
          .run(
            id,
            choice(field(f, "section"), sections),
            field(f, "title"),
            field(f, "body", 20000),
            image,
            pub,
            now,
            now,
          );
      } else if (mode === "Vacancies") {
        if (f.get("archive") === "on") {
          await db
            .prepare(
              "UPDATE jobs SET archived=1,published=0,updated_at=? WHERE id=?",
            )
            .run(now, id);
        } else {
          const keys = Object.keys(jobFields);
          const vals = keys.map((k) => field(f, k, 3000, k === "salary"));
          await db
            .prepare(
              "INSERT INTO jobs (id," +
                keys.join(",") +
                ",published,created_at,updated_at) VALUES (" +
                Array(keys.length + 4)
                  .fill("?")
                  .join(",") +
                ") ON CONFLICT(id) DO UPDATE SET " +
                [...keys, "published", "updated_at"]
                  .map((k) => k + "=excluded." + k)
                  .join(","),
            )
            .run(id, ...vals, pub, now, now);
        }
      } else {
        const table = mode === "Applications" ? "applications" : "enquiries";
        const status = choice(
          field(f, "status"),
          mode === "Applications" ? statuses : ["New", "In progress", "Closed"],
        );
        if (
          !(
            await db
              .prepare(
                "UPDATE " + table + " SET status=?,updated_at=? WHERE id=?",
              )
              .run(status, now, id)
          ).changes
        )
          throw new Invalid("Record no longer available.");
      }
      await db
        .prepare(
          "INSERT INTO activity_logs(id,timestamp,action,user_id,module,target,status) VALUES(?,?,?,?,?,?,?)",
        )
        .run(
          randomUUID(),
          now,
          "RECORD_UPDATED",
          guard.session.userId,
          mode,
          id,
          "success",
        );
    });
    revalidatePath("/corporate/dashboard/operations");
    return { ok: true, message: "Saved." };
  } catch (e) {
    return error(e);
  }
}
