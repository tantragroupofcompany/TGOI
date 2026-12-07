<!-- coderabbit-ai-generated:v1 -->

# Public release without a database

The default release uses version-controlled content and local assets. Leave TGOI_BACKEND_ENABLED unset or set to 0. The public pages, sitemap, and metadata do not read a database in this mode, even if an old DATABASE_URL is present. Contact uses phone/email/maps links. Corporate Access keeps its branded entry page with a service notice; sign-in, editing, enquiries and applications do not accept submissions. Existing database files and records are untouched.

## Deployment
Use the existing shoptantra/tgoi project, Next.js preset, and Node 24. Verify the default mode on Preview before promoting a reviewed commit to main. Production SEO is fixed to https://www.tantragroupofindustries.online; preserve the apex redirect. Confirm the six URLs, sitemap, images and unavailable status for corporate APIs on the deployed version. The existing deployment is the rollback point.

## Optional backend
<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:4c20c16df12bf1808a70e2d0346c1b01240fb1f3a72e40551dc545ad68827369 -->

The retained workflows require explicit TGOI_BACKEND_ENABLED=1. Verify the existing authentication configuration and durable stores before enabling it. Set CORPORATE_ACCESS_CODE, DATABASE_URL and the independently verified TGOI_DB_TARGET described in LAUNCH.md. Vercel additionally requires PostgreSQL with sslmode=verify-full, STORAGE_PROVIDER=s3 and STORAGE_BUCKET, plus working region/provider credentials and permissions. These settings select the backend; they do not verify connectivity. Follow CUTOVER.md before migrating records. Local development may use a disposable SQLite file with an explicit path and access code. The operator tools and prior database workflows are retained.

<!-- /coderabbit-ai-generated:v1 -->

Run npm run lint, npm run build, npm run typecheck, then npm test. The workflow suite opts into the backend on temporary stores. For a public-only smoke test, run npm start with the backend flag unset; GET all six routes and verify that a POST to /api/corporate/login returns 503, including when given a stale cookie. Do not use production credentials in the smoke test.
