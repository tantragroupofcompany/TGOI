<!-- coderabbit-ai-generated:v1 -->

# Corporate identity and account launch
Follow CUTOVER.md for backup, database import, media and rollback. With writers stopped and a verified backup, run `node scripts/apply-profile.mjs` against the migrated DATABASE_URL. It replaces exact legacy seed values only. Compare all published profiles with corporate records before promotion; preserve manual edits. Upload approved portraits, statements and social links through Corporate Access.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:619be09d8b7f33565419a0cb2c69a2ce7bd22a1a9eaac14ffd869add4a0413e5 -->

### Leadership provisioning and recovery

Complete the applicable path in CUTOVER.md first. Use Node 24. Independently confirm the intended SHOPTANTRA database host, port and database name with its owner. Set server-only TGOI_DB_TARGET to exactly host[:port]/database (no protocol or credentials), and supply DATABASE_URL privately with an explicit username, the same host and database, and only the query parameter sslmode=verify-full. Use the platform CA trust store or an approved CA via NODE_EXTRA_CA_CERTS; never disable TLS verification. Use a separate restricted runtime role. Set TGOI_BACKEND_ENABLED=1, TGOI_CORPORATE_AUTH_ENABLED=1, a private CORPORATE_ACCESS_CODE, STORAGE_PROVIDER=s3, STORAGE_BUCKET and the correct region and server-side storage credentials. The runtime needs bucket health (HeadBucket) and operation-specific object permissions. Keep all credentials out of command arguments, browser variables and logs.

After independently verifying a restorable backup and rehearsing on an isolated restore, use a private operator environment with TGOI_CORPORATE_BOOTSTRAP_ENABLED=1. Set TGOI_FOUNDER_USERNAME, TGOI_CEO_USERNAME and TGOI_CHAIRMAN_USERNAME to distinct normalized usernames. Supply initial passwords either via a secret manager on stdin as JSON keyed by FOUNDER, CEO_MD and CHAIRMAN, or via --from-env with TGOI_FOUNDER_INITIAL_PASSWORD, TGOI_CEO_INITIAL_PASSWORD and TGOI_CHAIRMAN_INITIAL_PASSWORD. Each password must be at least 14 characters and no more than 72 bytes.

Run node scripts/bootstrap-leadership.mjs --check first (add --from-env for environment input). After the authorized operator verifies the target, run the same command with --verified-backup instead of --check. A collision, including historical role duplicates, requires private reconciliation. Do not rename, delete or reactivate accounts to make the check pass. Matching active identities retain their password hashes. Disable bootstrap and remove temporary inputs immediately afterwards. First login requires rotation and the private access code.

For recovery after independent identity verification, pipe the temporary password privately to node scripts/corporate-account.mjs reset IDENTIFIER --check, then repeat without --check only when authorized. Reset revokes prior sessions. Founder recovery requires an operator; the Founder can manage other executives in Corporate users. Never supply --local-fixture to production commands.

<!-- /coderabbit-ai-generated:v1 -->

## Search Console
After deploying, verify the live www sitemap lists the six .online URLs. In [Google Search Console](https://search.google.com/search-console), add a Domain property for tantragroupofindustries.online. Copy Google's unique verification TXT value into a new GoDaddy record; preserve existing records and nameservers. Select Verify and keep the record. In Sitemaps submit https://www.tantragroupofindustries.online/sitemap.xml and monitor processing. Inspect the homepage and other canonical URLs. Submission does not guarantee indexing or rankings. See [Google ownership verification](https://support.google.com/webmasters/answer/9008080) and [sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).
