<!-- coderabbit-ai-generated:v1 -->

# Vercel cutover runbook

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:87fa69537e1b102b329e169a80b9c83cdccc06efcbdf6c87053c644551606c86 -->

The known live canonical origin is https://www.tantragroupofindustries.online. The apex currently redirects there. The candidate declares the apex canonical. Obtain owner authorization to reverse the redirect and verify HTTPS on both hosts before serving the new release. Recheck the domains in the owning Vercel project before any change. Use `vercel whoami`, inspect the existing team's projects and production deployment, then link by its verified project ID; do not create a new project. Confirm Git integration, production branch, project root, Node 24, Next.js framework preset, `npm ci`, and `npm run build`. Do not promote an unrelated preview.

<!-- /coderabbit-ai-generated:v1 -->

## Stores and backup

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:2919f1db1c8218a0d51cb668d0306300069aabbe0137f248a79fd7cedfe966e3 -->

The production runtime requires a managed PostgreSQL database and a private S3-compatible bucket. Configure DATABASE_URL (TLS with sslmode=verify-full), STORAGE_PROVIDER=s3, STORAGE_BUCKET, AWS_REGION, server-only provider credentials or an equivalent role, and AWS_ENDPOINT_URL_S3 for a compatible non-AWS service. Do not place any of these in NEXT_PUBLIC variables. Keep CORPORATE_ACCESS_CODE private. Set NEXT_PUBLIC_SITE_URL to the approved HTTPS apex origin before building. Use separate preview resources. <!-- coderabbit-ai-generated:v1 -->

<!-- /coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:99a3251b264812a73682e18569ae9b1418f6000d9053931929060bda0436328f -->

Block public access at bucket level, require TLS, enable encryption and versioning, restrict service permissions to images/ and resumes/, set retention policies and test a version restore. The SQL migration enables row-level security and revokes public gateway grants on every table. Use a private server database role with explicit access and suitable RLS policies or the migration owner; never use a browser-facing database key.

<!-- /coderabbit-ai-generated:v1 --> Enable PostgreSQL automated encrypted backups and point-in-time recovery. Retain database snapshots and object versions for the same restore window; some historical versions contain applicant data.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:a17dcb872acd950e80f0323db80623e67999350892a16cbc95782d5757adaba6 -->

1. Identify the authoritative source database and uploads owner. Runtime files from one serverless invocation, an empty directory or a local preview are not proof that there is no production data. Freeze old writes or coordinate a maintenance window; export the authoritative uploads and capture their inventory. With SQLite access run `node scripts/backup-sqlite.mjs SOURCE PRIVATE_BACKUP_DIR`. Keep the original snapshot read-only. If multiple instances accepted writes, reconcile their records first.
2. Restore a disposable copy of the source snapshot. If below version 4, run the application's **local SQLite path** on the copy with DATABASE_URL set to its absolute file path, VERCEL and STORAGE_PROVIDER unset, bound only to loopback. Request the home page, stop the process, and snapshot that upgraded copy. Never upgrade the only source copy. Review schema/triggers, counts, foreign keys, and constraints before proceeding.
3. With DATABASE_URL set privately to an **empty destination** database, run `node scripts/migrate-postgres.mjs UPGRADED_SNAPSHOT`. All 14 source tables are imported in one transaction; each returned value, binary field and table count is compared before commit. Conflicting tables abort; nothing is dropped. The importer accepts schema versions 4 and 5 and installs the company governance schema. For an existing PostgreSQL deployment, restore a separate backup and rehearse migrations/003-company-governance.sql in one transaction (psql -1 -v ON_ERROR_STOP=1). Verify ShopTantra is already visible and confirm that the runtime role cannot alter tables or disable triggers. Do not run a migration on the authoritative store until the backup restore, permissions and change are approved. The schema creates a separate media metadata table. Do not skip migration and seed a blank production system. Review role assignments and decide whether to revoke inherited sessions before opening access.
4. Run `node scripts/import-media.mjs PRIVATE_COPY_OF_PUBLIC_UPLOADS`. Only known image formats are accepted. Originals are checked against stored bytes; existing different objects and unknown files require investigation. Historical /uploads URLs are preserved. New uploads are normalized to WebP under images/. Historical resume bytes stay in PostgreSQL; new resumes use the private resumes/ prefix and require an authorized application download. No public contact attachment endpoint exists.
5. Check counts, compare metadata, test restore, and run the smoke suite against synthetic data in staging. `npm test` creates a disposable SQLite database. To exercise PostgreSQL, set TGOI_TEST_PG_SOCKET to an isolated local PostgreSQL Unix socket with permission to create test databases. To exercise objects in this mode use a disposable S3-compatible endpoint and bucket. Do not point test credentials at production.
6. Verify the six public pages, sidebar access, denied anonymous writes, authorized create/update/unpublish, login/logout, contact and recruitment with consent, image readback, private resume downloads, sitemap, TLS and canonical redirect. Inspect build and runtime logs in the linked Vercel project. After write freeze, repeat the final migration into a clean database if production has changed; switch traffic only after validation. Record the source/target snapshots, branch SHA, actual deployment ID and cutover time.
7. Rollback: keep the prior deployment and original stores intact. Before accepting new writes, traffic can return to the old deployment. After cutover writes, stop writes and reconcile new PostgreSQL records and bucket versions before rollback; never overwrite either store with a stale backup.


<!-- /coderabbit-ai-generated:v1 -->