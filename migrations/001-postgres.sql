CREATE TABLE corporate_users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  username TEXT UNIQUE,
  password_hash TEXT,
  role TEXT NOT NULL,
  is_active BIGINT NOT NULL DEFAULT 1,
  last_login_at BIGINT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS executive_active_role ON corporate_users(role) WHERE is_active=1 AND role IN ('FOUNDER','CEO_MD','CHAIRMAN');

CREATE TABLE editorial (
 id TEXT PRIMARY KEY, section TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, image TEXT NOT NULL DEFAULT '',
 published BIGINT NOT NULL DEFAULT 0, created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL
);

CREATE TABLE jobs (
 id TEXT PRIMARY KEY,title TEXT NOT NULL,category TEXT NOT NULL,location TEXT NOT NULL,
 employment_type TEXT NOT NULL,description TEXT NOT NULL,responsibilities TEXT NOT NULL,qualification TEXT NOT NULL,
 experience TEXT NOT NULL,salary TEXT NOT NULL DEFAULT '',published BIGINT NOT NULL DEFAULT 0,
 archived BIGINT NOT NULL DEFAULT 0,created_at BIGINT NOT NULL,updated_at BIGINT NOT NULL
);

CREATE TABLE applications (
 id TEXT PRIMARY KEY,job_id TEXT NOT NULL REFERENCES jobs(id),name TEXT NOT NULL,email TEXT NOT NULL,
 mobile TEXT NOT NULL,qualification TEXT NOT NULL,experience TEXT NOT NULL,cover TEXT NOT NULL,
 resume BYTEA NOT NULL,consent_at BIGINT NOT NULL,status TEXT NOT NULL DEFAULT 'Received',
 created_at BIGINT NOT NULL,updated_at BIGINT NOT NULL
);

CREATE TABLE enquiries (
 id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL,mobile TEXT NOT NULL,subject TEXT NOT NULL,
 kind TEXT NOT NULL,message TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'New',created_at BIGINT NOT NULL,updated_at BIGINT NOT NULL
);

CREATE TABLE submission_limits (bucket TEXT PRIMARY KEY,start BIGINT NOT NULL,count BIGINT NOT NULL);

CREATE TABLE corporate_sessions (
  digest TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES corporate_users(id) ON DELETE CASCADE,
  created_at BIGINT NOT NULL, expires_at BIGINT NOT NULL
);

CREATE TABLE leadership_members (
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
  display_order BIGINT NOT NULL DEFAULT 0,
  is_active BIGINT NOT NULL DEFAULT 1,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE companies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  logo TEXT NOT NULL DEFAULT '',
  short_description TEXT NOT NULL DEFAULT '',
  full_description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'LIVE',
  founded TEXT,
  display_order BIGINT NOT NULL DEFAULT 0,
  featured BIGINT NOT NULL DEFAULT 0,
  is_active BIGINT NOT NULL DEFAULT 1,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
, image TEXT NOT NULL DEFAULT '');

CREATE TABLE website_links (
  id TEXT PRIMARY KEY,
  company_id TEXT,
  url TEXT NOT NULL DEFAULT '',
  label TEXT NOT NULL DEFAULT '',
  display_order BIGINT NOT NULL DEFAULT 0,
  is_active BIGINT NOT NULL DEFAULT 1,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE contact_details (
  id BIGINT PRIMARY KEY CHECK (id = 1),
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
  updated_at BIGINT NOT NULL
);

CREATE TABLE branding (
  id BIGINT PRIMARY KEY CHECK (id = 1),
  company_name TEXT NOT NULL DEFAULT 'TANTRA GROUP OF INDUSTRIES',
  short_name TEXT NOT NULL DEFAULT 'TGOI',
  tagline TEXT NOT NULL DEFAULT '',
  logo_path TEXT NOT NULL DEFAULT '/logo/tgoi-logo.svg',
  favicon_path TEXT NOT NULL DEFAULT '/icon.svg',
  updated_at BIGINT NOT NULL
);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

CREATE TABLE activity_logs (
  id TEXT PRIMARY KEY,
  timestamp BIGINT NOT NULL,
  action TEXT NOT NULL,
  user_id TEXT,
  user_name TEXT,
  role TEXT,
  module TEXT,
  target TEXT,
  status TEXT,
  meta TEXT
);

CREATE INDEX editorial_public ON editorial(section,published,updated_at);

CREATE INDEX applications_by_job ON applications(job_id,created_at);

CREATE INDEX enquiries_date ON enquiries(created_at);

CREATE INDEX session_expiry ON corporate_sessions(expires_at);

CREATE INDEX session_owner ON corporate_sessions(user_id);

CREATE TABLE media_assets (key TEXT PRIMARY KEY, mime TEXT NOT NULL, bytes BIGINT NOT NULL, created_at BIGINT NOT NULL);

-- The website accesses data through its server. A hosted REST gateway must
-- never receive implicit access to any migrated table, including resumes.
DO $privacy$
DECLARE table_name text; gateway_role text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['corporate_users','corporate_sessions','editorial','jobs','applications','enquiries','submission_limits','leadership_members','companies','website_links','contact_details','branding','settings','activity_logs','media_assets']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC', table_name);
    FOREACH gateway_role IN ARRAY ARRAY['anon','authenticated']
    LOOP
      IF EXISTS (SELECT FROM pg_roles WHERE rolname=gateway_role) THEN
        EXECUTE format('REVOKE ALL ON public.%I FROM %I',table_name,gateway_role);
      END IF;
    END LOOP;
  END LOOP;
END
$privacy$;
