<!-- coderabbit-ai-generated:v1 -->

# Corporate portal operations

Use Node 24 and the committed lockfile. Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm run build`, and `npm test`. The test starts a separate local production process against a temporary SQLite database, provisions synthetic users and removes the fixture. For local development run `npm run dev`. The runtime creates the schema and seeds empty tables. Local images live in ignored public/uploads. Local documents and credentials live in the ignored database.

## Preserve production before linking

Identify the **parent company** team, Vercel project, current deployment, database, upload store, and both domain assignments with the owner. Record the current deployment ID for rollback. Do not point a preview at production credentials. Freeze legacy writes for the final copy. Back up the authoritative database and uploads into restricted storage. For a SQLite source use `python3 scripts/backup-sqlite.py SOURCE.db NEW_BACKUP.db` (Python 3.11+). The online backup API includes committed WAL changes. Retain its SHA-256 privately. The command checks integrity, foreign keys and table counts; it refuses to overwrite an existing destination. Restore and test a separate copy.

The application supports managed libSQL without changing the legacy SQLite data model. Import the verified backup into a **new** managed database using its provider's import facility. Compare table counts, primary keys, values and relationships before and after import. Check references between links and companies. Rehearse the additive schema upgrade against that copy. Preserve existing people, companies, branding and contact edits; the automatic seed does not replace populated tables. Have management reconcile old placeholder rows with the supplied identities before launch. Copy legacy images to managed storage and reconcile paths before switching traffic. Do not use a PostgreSQL connection string with this adapter.

## Private configuration

Set DATABASE_URL to the managed libSQL endpoint and DATABASE_AUTH_TOKEN to the scoped server token. Use a private Vercel Blob store and set BLOB_READ_WRITE_TOKEN. Only the images/ prefix can be read through the public image route. Resumes are size-limited PDFs in the managed database and are returned only as attachments after an employment permission check. Configure CORPORATE_ACCESS_CODE privately with a random gate code. Set NEXT_PUBLIC_SITE_URL to https://tantragroupofindustries.online. Do not prefix credentials with NEXT_PUBLIC_. Agree retention, deletion and backup policies with the owner before accepting applicant data.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:7c1555b7164fba7fcbafe22b86f7e7a1035d57fe9f2b31b7ad0f6a1dda2eb352 -->

After initializing the intended database, use a trusted operator shell and a secret manager to supply DATABASE_URL, DATABASE_AUTH_TOKEN and TEMPORARY_PASSWORD. Run `node scripts/corporate-account.mjs bootstrap ROLE` for FOUNDER, CEO (CEO & MD) and CHAIRMAN, supplying the corresponding temporary password separately. Existing matching accounts are never overwritten by bootstrap. Do not paste passwords into terminal commands, logs or Git. Require the account holder to complete rotation. For recovery confirm the officer's identity out of band, have the signed-in Founder authorize the target account under Corporate users, then within 15 minutes use the same trusted process with `reset ROLE` and a new temporary secret. Reset revokes all existing sessions. Clear temporary environment variables immediately. There is no public registration. Legacy records are preserved. Only the three configured username/role pairs can sign in. Reset approval is single-use.

<!-- /coderabbit-ai-generated:v1 -->

## Deploy and verify

Authenticate with `vercel login` then `vercel whoami`. Confirm team, project ID and domains before `vercel link` and `vercel pull --environment=production`. Verify all required variable names without printing their values. Validate against a staging database and private blob store, including permission changes, image readback, private resume download, contact submissions, and account recovery. Build using the linked project configuration. Deploy with `vercel --prod` only after backup/restore verification and successful staging checks. Inspect deployment logs, both HTTPS hosts, canonical redirects, and private-route protection. Roll back the deployment if any check fails; preserve new submissions during rollback.

In GoDaddy change only the records Vercel requests for this project's root and www hosts. Preserve unrelated TXT/MX/SPF/DKIM/DMARC/CAA records and nameservers. Make the apex canonical in Vercel and check www redirects to it. In Google Search Console add the Domain property tantragroupofindustries.online, copy its exact TXT verification value into GoDaddy, verify ownership, and submit https://tantragroupofindustries.online/sitemap.xml. Inspect a public URL and monitor indexing reports. Verification does not guarantee a ranking or indexing date.
