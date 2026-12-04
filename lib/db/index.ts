import "server-only";
import {
  createClient,
  type Client,
  type Transaction,
  type InValue,
} from "@libsql/client";
import { fallbackContent, fallbackLeadershipSeed } from "@/data/fallback-data";
export interface DbRow {
  [key: string]: string | number | null;
}
function adapter(client: Client | Transaction) {
  return {
    prepare(sql: string) {
      const execute = (args: InValue[]) => client.execute({ sql, args });
      return {
        run: (...args: InValue[]) => execute(args),
        get: async (...args: InValue[]) => (await execute(args)).rows[0],
        all: async (...args: InValue[]) => (await execute(args)).rows,
      };
    },
  };
}
let ready: Promise<ReturnType<typeof adapter>> | undefined;
export function getDb() {
  return (ready ??= initialize().catch((error) => {
    ready = undefined;
    throw error;
  }));
}
async function initialize() {
  const url = process.env.DATABASE_URL || "file:data/tgoi.db";
  if (
    process.env.VERCEL &&
    (!/^(libsql|https):/.test(url) || !process.env.DATABASE_AUTH_TOKEN)
  )
    throw new Error("Managed database configuration required.");
  const client = createClient({
    url,
    authToken: process.env.DATABASE_AUTH_TOKEN,
  });
  try {
    const handle = adapter(client);
    // Existing installations run no DDL on the steady-state read path.
    try {
      if (
        await handle
          .prepare("SELECT id FROM portal_migrations WHERE id='portal-v2'")
          .get()
      )
        return handle;
    } catch (error) {
      if (!String(error).includes("no such table")) throw error;
    }
    const tx = await client.transaction("write");
    try {
      await tx.executeMultiple(SCHEMA_SQL);
      if (
        !(await tx.execute("PRAGMA table_info(companies)")).rows.some(
          (r) => r.name === "image",
        )
      )
        await tx.execute(
          "ALTER TABLE companies ADD COLUMN image TEXT NOT NULL DEFAULT ''",
        );
      const writable = adapter(tx);
      if (
        !(await writable
          .prepare("SELECT id FROM portal_migrations WHERE id='portal-v2'")
          .get())
      ) {
        if (
          !(await writable
            .prepare("SELECT 1 FROM portal_migrations LIMIT 1")
            .get())
        )
          await seedIfEmpty(writable);
        await writable
          .prepare("INSERT INTO portal_migrations VALUES ('portal-v2')")
          .run();
      }
      await tx.commit();
    } finally {
      tx.close();
    }
    return handle;
  } catch (error) {
    client.close();
    throw error;
  }
}
const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS portal_migrations (id TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY,user_id TEXT NOT NULL, expires INTEGER NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS password_rotation (user_id TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS permissions (role TEXT NOT NULL,module TEXT NOT NULL,allowed INTEGER NOT NULL,PRIMARY KEY(role,module));
CREATE TABLE IF NOT EXISTS throttles (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS enquiries (id TEXT PRIMARY KEY,created INTEGER NOT NULL,name TEXT,email TEXT,mobile TEXT,subject TEXT,kind TEXT,message TEXT);
CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY,title TEXT,category TEXT,qualifications TEXT,responsibilities TEXT,employment TEXT,location TEXT,description TEXT,published INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS applications (id TEXT PRIMARY KEY,job_id TEXT,position TEXT,name TEXT,email TEXT,mobile TEXT,qualification TEXT,experience TEXT,letter TEXT,resume BLOB NOT NULL,status TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS pages (slug TEXT PRIMARY KEY,draft TEXT NOT NULL,published TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS corporate_users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  username TEXT UNIQUE,
  password_hash TEXT,
  role TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  last_login_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS leadership_members (
  id TEXT PRIMARY KEY,
  role_key TEXT NOT NULL,
  role_label TEXT NOT NULL DEFAULT '',
  full_name TEXT NOT NULL DEFAULT '',
  photo TEXT,
  photo_alt TEXT NOT NULL DEFAULT '',
  short_intro TEXT NOT NULL DEFAULT '',
  biography TEXT NOT NULL DEFAULT '',
  insight_heading TEXT NOT NULL DEFAULT '',
  insight_statement TEXT NOT NULL DEFAULT '',
  message_heading TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  logo TEXT NOT NULL DEFAULT '',
  short_description TEXT NOT NULL DEFAULT '',
  full_description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'LIVE',
  founded TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  featured INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS website_links (
  id TEXT PRIMARY KEY,
  company_id TEXT,
  url TEXT NOT NULL DEFAULT '',
  label TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS contact_details (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  office_hours TEXT NOT NULL DEFAULT '',
  instagram TEXT NOT NULL DEFAULT '',
  facebook TEXT NOT NULL DEFAULT '',
  linkedin TEXT NOT NULL DEFAULT '',
  youtube TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  notice TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS branding (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  company_name TEXT NOT NULL DEFAULT 'TANTRA GROUP OF INDUSTRIES',
  short_name TEXT NOT NULL DEFAULT 'TGOI',
  tagline TEXT NOT NULL DEFAULT '',
  logo_path TEXT NOT NULL DEFAULT '/images/tgoi-logo.webp',
  favicon_path TEXT NOT NULL DEFAULT '/icon.png',
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id TEXT PRIMARY KEY,
  timestamp INTEGER NOT NULL,
  action TEXT NOT NULL,
  user_id TEXT,
  user_name TEXT,
  role TEXT,
  module TEXT,
  target TEXT,
  status TEXT,
  meta TEXT
);
`;

async function seedIfEmpty(handle: ReturnType<typeof adapter>) {
  const now = Date.now();

  const leaderCount = (
    (await handle
      .prepare("SELECT COUNT(*) AS n FROM leadership_members")
      .get()) as DbRow
  ).n;
  if (Number(leaderCount) === 0) {
    const insert = handle.prepare(
      `INSERT INTO leadership_members
        (id, role_key, role_label, full_name, photo, photo_alt, short_intro, biography,
         insight_heading, insight_statement, message_heading, message, display_order, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const row of fallbackLeadershipSeed) {
      await insert.run(
        row.id,
        row.roleKey,
        row.roleLabel,
        row.fullName,
        row.photo,
        row.photoAlt,
        row.shortIntro,
        row.biography,
        row.insightHeading,
        row.insightStatement,
        row.messageHeading,
        row.message,
        row.displayOrder,
        1,
        now,
        now,
      );
    }
  }

  const companyCount = (
    (await handle.prepare("SELECT COUNT(*) AS n FROM companies").get()) as DbRow
  ).n;
  if (Number(companyCount) === 0) {
    const insert = handle.prepare(
      `INSERT INTO companies
        (id, name, logo, short_description, full_description, category, website, status, founded,
         display_order, featured, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const [index, c] of fallbackContent.companies.entries()) {
      await insert.run(
        c.id,
        c.name,
        c.logo,
        c.description,
        c.description,
        c.category,
        c.website,
        c.status,
        c.founded ?? null,
        index * 10,
        c.featured ? 1 : 0,
        1,
        now,
        now,
      );
    }
  }

  const linkCount = (
    (await handle
      .prepare("SELECT COUNT(*) AS n FROM website_links")
      .get()) as DbRow
  ).n;
  if (Number(linkCount) === 0) {
    const insert = handle.prepare(
      `INSERT INTO website_links (id, company_id, url, label, display_order, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const [index, link] of fallbackContent.websiteLinks.entries()) {
      await insert.run(
        link.id,
        link.companyId,
        link.url,
        link.label,
        index * 10,
        1,
        now,
        now,
      );
    }
  }

  const contactCount = (
    (await handle
      .prepare("SELECT COUNT(*) AS n FROM contact_details")
      .get()) as DbRow
  ).n;
  if (Number(contactCount) === 0) {
    await handle
      .prepare(
        `INSERT INTO contact_details
          (id, email, phone, address, website, office_hours, instagram, facebook, linkedin, youtube, note, notice, updated_at)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        fallbackContent.contact.email,
        fallbackContent.contact.phone,
        fallbackContent.contact.address,
        fallbackContent.contact.website,
        fallbackContent.contact.officeHours,
        fallbackContent.contact.social.instagram,
        fallbackContent.contact.social.facebook,
        fallbackContent.contact.social.linkedin,
        fallbackContent.contact.social.youtube,
        fallbackContent.contact.note,
        fallbackContent.contact.notice,
        now,
      );
  }

  const brandingCount = (
    (await handle.prepare("SELECT COUNT(*) AS n FROM branding").get()) as DbRow
  ).n;
  if (Number(brandingCount) === 0) {
    await handle
      .prepare(
        `INSERT INTO branding (id, company_name, short_name, tagline, logo_path, favicon_path, updated_at)
         VALUES (1, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        fallbackContent.branding.companyName,
        fallbackContent.branding.shortName,
        fallbackContent.branding.tagline,
        fallbackContent.branding.logoPath,
        fallbackContent.branding.faviconPath,
        now,
      );
  }

  const settingsCount = (
    (await handle.prepare("SELECT COUNT(*) AS n FROM settings").get()) as DbRow
  ).n;
  if (Number(settingsCount) === 0) {
    const insert = handle.prepare(
      "INSERT INTO settings (key, value) VALUES (?, ?)",
    );
    const settingsEntries = Object.entries(fallbackContent.settings);
    for (const [key, value] of settingsEntries) {
      await insert.run(
        key,
        typeof value === "boolean" ? (value ? "1" : "0") : String(value),
      );
    }
  }
}
