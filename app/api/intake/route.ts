import { getDb } from "@/lib/db";
import { consumeAttempt } from "@/lib/security/rate-limit";
import { field } from "@/lib/portal";
import { randomUUID } from "node:crypto";
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
export async function POST(req: Request) {
  if (
    req.headers.get("origin") !==
    new URL(req.url).protocol + "//" + req.headers.get("host")
  )
    return fail("Invalid origin.", 403);
  if (Number(req.headers.get("content-length")) > 1200000)
    return fail("Form exceeds 1 MB.", 413);
  const ip = req.headers.get("x-vercel-forwarded-for") || "local";
  const allowed = await consumeAttempt("intake:" + ip, 8).catch(() => null);
  if (allowed === null)
    return fail(
      "Submissions are temporarily unavailable. Please try again later.",
      503,
    );
  if (!allowed) return fail("Please try again later.", 429);
  const reader = req.body?.getReader();
  if (!reader) return fail("Missing form.");
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 1200000) {
      await reader.cancel();
      return fail("Form too large.", 413);
    }
    chunks.push(new Uint8Array(value));
  }
  const db = await getDb();
  try {
    const f = await new Response(new Blob(chunks), {
      headers: { "content-type": req.headers.get("content-type") || "" },
    }).formData();
    if (f.get("company_url")) return fail("Invalid form.");
    const name = field(f, "name"),
      email = field(f, "email", 254),
      mobile = field(f, "mobile", 22),
      id = randomUUID(),
      now = Date.now();
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !/^\+?[\d ()-]{7,21}$/.test(mobile)
    )
      return fail("Check your email and mobile number.");
    if (f.get("kind") === "application") {
      const resume = f.get("resume");
      if (
        !(resume instanceof File) ||
        resume.type !== "application/pdf" ||
        resume.size > 1000000
      )
        return fail("Upload a PDF up to 1 MB.");
      const bytes = Buffer.from(await resume.arrayBuffer());
      if (
        !bytes.subarray(0, 5).equals(Buffer.from("%PDF-")) ||
        !bytes.subarray(-1024).includes("%%EOF")
      )
        return fail("Invalid PDF.");
      const result = await db
        .prepare(
          "INSERT INTO applications SELECT ?,id,title,?,?,?,?,?,?,?,'Received',? FROM jobs WHERE id=? AND published=1",
        )
        .run(
          id,
          name,
          email,
          mobile,
          field(f, "qualification"),
          field(f, "experience"),
          field(f, "letter", 4000),
          bytes,
          now,
          field(f, "job"),
        );
      if (!result.rowsAffected)
        return fail("This opening is no longer available.", 409);
    } else if (
      f.get("kind") === "enquiry" &&
      ["Business", "General"].includes(String(f.get("type")))
    ) {
      await db
        .prepare("INSERT INTO enquiries VALUES (?,?,?,?,?,?,?,?)")
        .run(
          id,
          now,
          name,
          email,
          mobile,
          field(f, "subject"),
          field(f, "type"),
          field(f, "message", 4000),
        );
    } else return fail("Invalid form.");
    return Response.json({ received: true }, { status: 201 });
  } catch {
    return fail("Unable to accept the form. Check all fields and try again.");
  }
}
