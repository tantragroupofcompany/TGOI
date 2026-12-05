<!-- coderabbit-ai-generated:v1 -->

# Public release without a database

The default release uses version-controlled content and local assets. Leave TGOI_BACKEND_ENABLED unset or set to 0. The public pages, sitemap, and metadata do not read a database in this mode, even if an old DATABASE_URL is present. Contact uses phone/email/maps links. Corporate Access keeps its branded entry page with a service notice; sign-in, editing, enquiries and applications do not accept submissions. Existing database files and records are untouched.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:93ccea8e9bafd530eda6e97ddcf2a62fa3a7900c4482921d8b13b1a5ab9b3ee0 -->

## Deployment
Use the existing shoptantra/tgoi project, Next.js preset, and Node 24. Verify the default mode on Preview before promoting a reviewed commit to main. This release uses https://tantragroupofindustries.online as its canonical origin. Verify the assigned TGOI domains and obtain owner approval to reverse the current apex-to-www redirect before cutover. Confirm the six main pages plus /leadership, sitemap, images and unavailable status for corporate APIs on the deployed version. The existing deployment is the rollback point.

<!-- /coderabbit-ai-generated:v1 -->

## Optional backend
The retained workflows require explicit TGOI_BACKEND_ENABLED=1. Verify the existing authentication configuration and durable stores before enabling it. Set CORPORATE_ACCESS_CODE and DATABASE_URL. Vercel additionally requires PostgreSQL with sslmode=verify-full, STORAGE_PROVIDER=s3 and STORAGE_BUCKET, plus working region/provider credentials and permissions. These settings select the backend; they do not verify connectivity. Follow CUTOVER.md before migrating records. Local development may use a disposable SQLite file with an explicit path and access code. The operator tools and prior database workflows are retained.

Run npm run lint, npm run build, npm run typecheck, then npm test. The workflow suite opts into the backend on temporary stores. For a public-only smoke test, run npm start with the backend flag unset; GET all six routes and verify that a POST to /api/corporate/login returns 503, including when given a stale cookie. Do not use production credentials in the smoke test.
