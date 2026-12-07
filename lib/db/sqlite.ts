import "server-only";
import Database from "node:sqlite";
import { mkdirSync, existsSync, chmodSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fallbackContent, fallbackLeadershipSeed } from "@/data/fallback-data";

/**
 * TGOI database (Phase 4).
 *
 * Uses Node's built-in `node:sqlite` — a real SQL engine with zero native
 * dependencies, so it works on any environment that runs this codebase.
 *
 * Phase 4 stores content in a local SQLite file under data/tgoi.db (git
 * ignored, seeded from the static fallback content on first run). Production
 * can point DATABASE_URL at a managed file location or swap the store behind
 * this module (the read/write surface is intentionally small and database
 * agnostic). Migrations are versioned via PRAGMA user_version and are
 * additive — no destructive schema changes.
 */

export interface DbRow {
  [key: string]: string | number | null;
}

let db: Database.DatabaseSync | null = null;

function resolvePath(): string {
  const configured = process.env.DATABASE_URL;
  if (
    configured &&
    (configured.startsWith("file:") || !configured.includes(":"))
  ) {
    const raw = configured.startsWith("file:")
      ? configured.slice(5)
      : configured;
    return resolve(raw);
  }
  if (configured) throw new Error("Unsupported database configuration.");
  return join(process.cwd(), "data", "tgoi.db");
}

export function getDb(): Database.DatabaseSync {
  if (db) return db;

  const path = resolvePath();
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const existing = existsSync(path);
  const handle = new Database.DatabaseSync(path);
  try {
    chmodSync(path, 0o600);
    handle.exec(
      "PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;",
    );
    const version = Number(
      handle.prepare("PRAGMA user_version").get()?.user_version,
    );
    if (version > 6) throw new Error("Unsupported database version.");
    if (version === 0) {
      if (existing)
        handle.prepare("VACUUM INTO ?").run(path + ".backup-" + Date.now());
      handle.exec("BEGIN IMMEDIATE");
      handle.exec(SCHEMA_SQL);
      seedIfEmpty(handle);
      handle.exec("PRAGMA user_version=1; COMMIT");
    }
    if (version < 2) {
      if (existing && version === 1)
        handle.prepare("VACUUM INTO ?").run(path + ".backup-" + Date.now());
      handle.exec("BEGIN IMMEDIATE");
      const insert = handle.prepare(
        "INSERT OR IGNORE INTO companies(id,name,category,status,display_order,created_at,updated_at) VALUES(?,?,?,'COMING_SOON',?,?,?)",
      );
      for (const [i, name] of [
        "APPTANTRA",
        "PROJECTTANTRA",
        "Future Business Ventures",
      ].entries()) {
        insert.run(
          name.toLowerCase().replaceAll(" ", "-"),
          name,
          "Business division",
          (i + 1) * 10,
          Date.now(),
          Date.now(),
        );
      }
      handle.exec("PRAGMA user_version=2; COMMIT");
    }
    if (version < 3) {
      if (existing && version === 2)
        handle.prepare("VACUUM INTO ?").run(path + ".backup-" + Date.now());
      handle.exec(
        "BEGIN IMMEDIATE; ALTER TABLE companies ADD COLUMN image TEXT NOT NULL DEFAULT ''; PRAGMA user_version=3; COMMIT",
      );
    }
    if (version < 4) {
      if (existing && version === 3)
        handle.prepare("VACUUM INTO ?").run(path + ".backup-" + Date.now());
      handle.exec("BEGIN IMMEDIATE");
      const insert = handle.prepare(
        "INSERT OR IGNORE INTO editorial(id,section,title,body,published,created_at,updated_at) VALUES(?,?,?,?,1,?,?)",
      );
      const now = Date.now();
      const values = [
        [
          "intro-welcome",
          "Introduction",
          "Introduction to the group",
          fallbackContent.aboutParagraphs[0],
        ],
        [
          "intro-vision",
          "Introduction",
          "Vision and mission",
          fallbackContent.vision.statement +
            "\n" +
            fallbackContent.mission.points
              .map((p) => "**" + p.title + "** — " + p.text)
              .join("\n"),
        ],
        [
          "intro-values",
          "Introduction",
          "Our values",
          fallbackContent.pillars
            .map((p) => "**" + p.title + "** — " + p.text)
            .join("\n"),
        ],
        [
          "about-identity",
          "About",
          "Corporate identity",
          fallbackContent.aboutParagraphs[1],
        ],
        [
          "about-expansion",
          "About",
          "Future expansion",
          fallbackContent.mission.points.at(-1)?.text || "",
        ],
      ];
      values.forEach(([id, section, title, body], i) =>
        insert.run(id, section, title, body, now, now - i),
      );
      handle.exec("PRAGMA user_version=4; COMMIT");
    }
    if (version < 5) {
      if (existing && version === 4)
        handle.prepare("VACUUM INTO ?").run(path + ".backup-" + Date.now());
      handle.exec(`BEGIN IMMEDIATE;
ALTER TABLE companies ADD COLUMN legal_name TEXT NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN contact_email TEXT NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN contact_number TEXT NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN address TEXT NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN registration TEXT NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN revision TEXT NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN proposal TEXT NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN archive_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE companies ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
ALTER TABLE companies ADD COLUMN approved INTEGER NOT NULL DEFAULT 0;
CREATE TRIGGER shoptantra_no_replace BEFORE INSERT ON companies WHEN EXISTS(SELECT 1 FROM companies c WHERE c.id=NEW.id AND (lower(c.id)='shoptantra' OR lower(trim(c.name))='shoptantra')) BEGIN SELECT RAISE(ABORT,'Protected company'); END;
CREATE TRIGGER shoptantra_keep BEFORE DELETE ON companies WHEN (lower(trim(OLD.name))='shoptantra' OR lower(OLD.id)='shoptantra') BEGIN SELECT RAISE(ABORT,'Protected company'); END;
CREATE TRIGGER shoptantra_visible BEFORE UPDATE ON companies WHEN (lower(trim(OLD.name))='shoptantra' OR lower(OLD.id)='shoptantra') AND (NEW.id<>OLD.id OR NEW.name<>OLD.name OR NEW.archived<>0 OR NEW.is_active<>1 OR NEW.status NOT IN ('LIVE','DEVELOPMENT','COMING_SOON')) BEGIN SELECT RAISE(ABORT,'Protected company'); END;
PRAGMA user_version=5; COMMIT`);
    }
    if (version < 6) handle.exec(`BEGIN IMMEDIATE; CREATE UNIQUE INDEX IF NOT EXISTS executive_active_role ON corporate_users(role) WHERE is_active=1 AND role IN ('FOUNDER','CEO_MD','CHAIRMAN'); PRAGMA user_version=6; COMMIT`);
    db = handle;
    return db;
  } catch (error) {
    handle.close();
    throw error;
  }
}

export function isMemoryDb(): boolean {
  return false;
}

const SCHEMA_SQL = `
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

CREATE TABLE IF NOT EXISTS editorial (
 id TEXT PRIMARY KEY, section TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, image TEXT NOT NULL DEFAULT '',
 published INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS editorial_public ON editorial(section,published,updated_at);
CREATE TABLE IF NOT EXISTS jobs (
 id TEXT PRIMARY KEY,title TEXT NOT NULL,category TEXT NOT NULL,location TEXT NOT NULL,
 employment_type TEXT NOT NULL,description TEXT NOT NULL,responsibilities TEXT NOT NULL,qualification TEXT NOT NULL,
 experience TEXT NOT NULL,salary TEXT NOT NULL DEFAULT '',published INTEGER NOT NULL DEFAULT 0,
 archived INTEGER NOT NULL DEFAULT 0,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS applications (
 id TEXT PRIMARY KEY,job_id TEXT NOT NULL REFERENCES jobs(id),name TEXT NOT NULL,email TEXT NOT NULL,
 mobile TEXT NOT NULL,qualification TEXT NOT NULL,experience TEXT NOT NULL,cover TEXT NOT NULL,
 resume BLOB NOT NULL,consent_at INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'Received',
 created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS applications_by_job ON applications(job_id,created_at);
CREATE TABLE IF NOT EXISTS enquiries (
 id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL,mobile TEXT NOT NULL,subject TEXT NOT NULL,
 kind TEXT NOT NULL,message TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'New',created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS enquiries_date ON enquiries(created_at);
CREATE TABLE IF NOT EXISTS submission_limits (bucket TEXT PRIMARY KEY,start INTEGER NOT NULL,count INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS corporate_sessions (
  digest TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES corporate_users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiry ON corporate_sessions(expires_at);
CREATE INDEX IF NOT EXISTS session_owner ON corporate_sessions(user_id);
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
  logo_path TEXT NOT NULL DEFAULT '/logo/tgoi-logo.svg',
  favicon_path TEXT NOT NULL DEFAULT '/icon.svg',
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

function seedIfEmpty(handle: Database.DatabaseSync): void {
  const now = Date.now();

  const leaderCount = (
    handle
      .prepare("SELECT COUNT(*) AS n FROM leadership_members")
      .get() as DbRow
  ).n;
  if (Number(leaderCount) === 0) {
    const insert = handle.prepare(
      `INSERT INTO leadership_members
        (id, role_key, role_label, full_name, photo, photo_alt, short_intro, biography,
         insight_heading, insight_statement, message_heading, message, display_order, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const row of fallbackLeadershipSeed) {
      insert.run(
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
    handle.prepare("SELECT COUNT(*) AS n FROM companies").get() as DbRow
  ).n;
  if (Number(companyCount) === 0) {
    const insert = handle.prepare(
      `INSERT INTO companies
        (id, name, logo, short_description, full_description, category, website, status, founded,
         display_order, featured, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    fallbackContent.companies.forEach((c, index) => {
      insert.run(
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
    });
  }

  const linkCount = (
    handle.prepare("SELECT COUNT(*) AS n FROM website_links").get() as DbRow
  ).n;
  if (Number(linkCount) === 0) {
    const insert = handle.prepare(
      `INSERT INTO website_links (id, company_id, url, label, display_order, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    fallbackContent.websiteLinks.forEach((link, index) => {
      insert.run(
        link.id,
        link.companyId,
        link.url,
        link.label,
        index * 10,
        1,
        now,
        now,
      );
    });
  }

  const contactCount = (
    handle.prepare("SELECT COUNT(*) AS n FROM contact_details").get() as DbRow
  ).n;
  if (Number(contactCount) === 0) {
    handle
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
    handle.prepare("SELECT COUNT(*) AS n FROM branding").get() as DbRow
  ).n;
  if (Number(brandingCount) === 0) {
    handle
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
    handle.prepare("SELECT COUNT(*) AS n FROM settings").get() as DbRow
  ).n;
  if (Number(settingsCount) === 0) {
    const insert = handle.prepare(
      "INSERT INTO settings (key, value) VALUES (?, ?)",
    );
    const settingsEntries = Object.entries(fallbackContent.settings);
    for (const [key, value] of settingsEntries) {
      insert.run(
        key,
        typeof value === "boolean" ? (value ? "1" : "0") : String(value),
      );
    }
  }
}
