<!-- coderabbit-ai-generated:v1 -->

# Vercel cutover runbook

The known live canonical origin is https://www.tantragroupofindustries.online. The apex already redirects there. Recheck the domains in the owning Vercel project before any change. Use `vercel whoami`, inspect the existing team's projects and production deployment, then link by its verified project ID; do not create a new project. Confirm Git integration, production branch, project root, Node 24, Next.js framework preset, `npm ci`, and `npm run build`. Do not promote an unrelated preview.

## Stores and backup

The production runtime requires a managed PostgreSQL database and a private S3-compatible bucket. Configure DATABASE_URL (TLS with sslmode=verify-full), STORAGE_PROVIDER=s3, STORAGE_BUCKET, AWS_REGION, server-only provider credentials or an equivalent role, and AWS_ENDPOINT_URL_S3 for a compatible non-AWS service. Do not place any of these in NEXT_PUBLIC variables. Keep CORPORATE_ACCESS_CODE private. Set NEXT_PUBLIC_SITE_URL to the canonical HTTPS www origin before building. Use separate preview resources. <!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:99a3251b264812a73682e18569ae9b1418f6000d9053931929060bda0436328f -->

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:4fb1a6102ba68cea89650fac465af88db12899ecb9b81cdcd756a530ceea714d -->

Block public access at bucket level, require TLS, enable encryption and versioning, restrict service permissions to images/ and resumes/, set retention policies and test a version restore. The SQL migration enables row-level security and revokes public gateway grants on every table. Use a dedicated non-owner runtime role with explicit grants and private RLS policies. Reserve schema ownership for migrations. Never use a browser-facing database key.

<!-- /coderabbit-ai-generated:v1 -->

<!-- /coderabbit-ai-generated:v1 --> Enable PostgreSQL automated encrypted backups and point-in-time recovery. Retain database snapshots and object versions for the same restore window; some historical versions contain applicant data.

1. Identify the authoritative source database and uploads owner. Runtime files from one serverless invocation, an empty directory or a local preview are not proof that there is no production data. Freeze old writes or coordinate a maintenance window; export the authoritative uploads and capture their inventory. With SQLite access run `node scripts/backup-sqlite.mjs SOURCE PRIVATE_BACKUP_DIR`. Keep the original snapshot read-only. If multiple instances accepted writes, reconcile their records first.
2. Restore a disposable copy of the source snapshot. If below version 4, run the application's **local SQLite path** on the copy with DATABASE_URL set to its absolute file path, VERCEL and STORAGE_PROVIDER unset, bound only to loopback. Request the home page, stop the process, and snapshot that upgraded copy. Never upgrade the only source copy. Review schema/triggers, counts, foreign keys, and constraints before proceeding.
<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:a7fe2e8ea225fd2cf7ddf4dfb9e0c9eb5575f4c5b555e7ac8c77206ce7c50938 -->

3. Choose exactly one database path:

   **A — Verified empty destination.** Import the authoritative, integrity-checked SQLite backup (schema v4–v6) into the existing approved empty PostgreSQL target with node scripts/migrate-postgres.mjs UPGRADED_SNAPSHOT. Set DATABASE_URL and the independently pinned TGOI_DB_TARGET described in LAUNCH.md. Baseline tables, row comparisons, migration 003, its version marker and triggers commit together. The importer refuses schema collisions and never drops existing objects. Complete the historical media import and inventory before opening writes.

   **B — Existing populated PostgreSQL baseline.** Never run the empty-target importer. Identify the existing schema owner, freeze writes, verify a recoverable backup and rehearse on an isolated restore first. Verify existing ShopTantra identity/visibility, all active and inactive role assignments, normalized username uniqueness, and inventory existing media references. Stop for reconciliation if the database has partial or untracked pre-release governance DDL. With migration-owner credentials pinned to the intended database, run node scripts/governance-release.mjs --apply --verified-backup. This serializes concurrent migrations, runs 003 and records version 3 atomically, and skips an already recorded version. A failure rolls back, preserving historical records. Never guess the ledger state, force the version marker or drop existing data to advance it.

   **Both paths — mandatory runtime verification.** Use PostgreSQL 15 or newer. Separate migration ownership from application access. The runtime must not own or inherit ownership of the database, schema, tables or guard functions, grant itself roles, bypass RLS, set session_replication_role, truncate protected tables, create triggers or create objects in public. Grant SELECT only on corporate_migrations; grant only the specific data operations needed for the portal with corresponding private RLS policies. The media deletion guard must be owned by a trusted migration role with visibility of every reference. Grant no public gateway access. Use the actual runtime credential with node scripts/governance-release.mjs --check-runtime: it resolves all ten governance columns, checks the ledger, unique index, enabled guards and grants. Verify actual read/write behavior on the rehearsal restore: all three accounts, correct role denial, session revocation, one approved persistent write, protected identity, private bucket PUT/GET/DELETE and backup restoration. A catalog check cannot prove each RLS policy or bucket permission. Re-run checks before authorizing production migration or deployment.

<!-- /coderabbit-ai-generated:v1 -->
4. Run `node scripts/import-media.mjs PRIVATE_COPY_OF_PUBLIC_UPLOADS`. Only known image formats are accepted. Originals are checked against stored bytes; existing different objects and unknown files require investigation. Historical /uploads URLs are preserved. New uploads are normalized to WebP under images/. Historical resume bytes stay in PostgreSQL; new resumes use the private resumes/ prefix and require an authorized application download. No public contact attachment endpoint exists.
<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:793c6251678ebf89671244db0208bffc47e712aeb02503869cee18bb8f1f61f1 -->

5. Check counts, compare metadata, test restore, and run the smoke suite against synthetic data in staging. `npm test` creates a disposable SQLite database. To exercise PostgreSQL, set PGUSER to the test database creator and TGOI_TEST_PG_SOCKET to its isolated Unix socket. The creator must be able to SET ROLE to a precreated non-owner, non-superuser NOLOGIN role named tgoi_smoke_runtime. Only grant this membership in a disposable test cluster. For the SQLite-to-PostgreSQL import rehearsal set TGOI_IMPORT_TEST_SOCKET instead. To exercise objects in this mode use a disposable S3-compatible endpoint and bucket. Do not point test credentials at production.

<!-- /coderabbit-ai-generated:v1 -->
6. Verify the six public pages, sidebar access, denied anonymous writes, authorized create/update/unpublish, login/logout, contact and recruitment with consent, image readback, private resume downloads, sitemap, TLS and canonical redirect. Inspect build and runtime logs in the linked Vercel project. After write freeze, repeat the final migration into a clean database if production has changed; switch traffic only after validation. Record the source/target snapshots, branch SHA, actual deployment ID and cutover time.
7. Rollback: keep the prior deployment and original stores intact. Before accepting new writes, traffic can return to the old deployment. After cutover writes, stop writes and reconcile new PostgreSQL records and bucket versions before rollback; never overwrite either store with a stale backup.
