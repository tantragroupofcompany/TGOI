<!-- coderabbit-ai-generated:v1 -->

# Corporate identity and account launch
Follow CUTOVER.md for backup, database import, media and rollback. With writers stopped and a verified backup, run `node scripts/apply-profile.mjs` against the migrated DATABASE_URL. It replaces exact legacy seed values only. Compare all published profiles with corporate records before promotion; preserve manual edits. Upload approved portraits, statements and social links through Corporate Access.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:0680254dcec6a7964058afeecbc21d2ccb2ee09b9732548780f0d0b2f51f7c97 -->

Keep the access code and every bootstrap credential server-only. On the existing TGOI project, enable TGOI_BACKEND_ENABLED=1 and TGOI_CORPORATE_AUTH_ENABLED=1 only with the verified managed PostgreSQL database (DATABASE_URL using sslmode=verify-full), private S3 configuration and CORPORATE_ACCESS_CODE. The auth switch can disable sign-in without disabling public content. Inspect runtime settings with `node scripts/bootstrap-leadership.mjs --check-auth` in the private target environment; the check prints names only and makes no connection.

Identify the authoritative database, inspect existing identities and grants, and test restoring its backup before provisioning. In a private operator process supply TGOI_CORPORATE_BOOTSTRAP_ENABLED=1 and the three TGOI_{FOUNDER,CEO,CHAIRMAN}_USERNAME and corresponding _INITIAL_PASSWORD secrets. Run `node scripts/bootstrap-leadership.mjs --from-env --check` for configuration validation. Only after verifying the target and restore, run `node scripts/bootstrap-leadership.mjs --from-env --verified-backup`. The flag records operator intent; it does not verify the backup. The transaction retains matching accounts and their password hashes and refuses unknown active identities. Remove bootstrap secrets and disable bootstrap after verification. First login requires rotation. Recovery remains Founder-controlled for other executives; use the private operator reset after independent identity verification for Founder recovery.

<!-- /coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:239ab8d806d2fa5eb5144747c847e25a7780950295212dff6f3d88756f5aa34e -->

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:5d580c89acbbc5872da1222432e8577f724ad894fae554b0fd8728693377a447 -->

## Search Console
After deploying, verify that the apex serves HTTPS directly and the sitemap lists all seven public URLs. In [Google Search Console](https://search.google.com/search-console), add a Domain property for tantragroupofindustries.online. Copy Google's unique verification TXT value into a new GoDaddy record; preserve existing records and nameservers. Select Verify and keep the record. In Sitemaps submit https://tantragroupofindustries.online/sitemap.xml and monitor processing. Inspect the homepage and other canonical URLs. Submission does not guarantee indexing or rankings. See [Google ownership verification](https://support.google.com/webmasters/answer/9008080) and [sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).

<!-- /coderabbit-ai-generated:v1 -->


<!-- /coderabbit-ai-generated:v1 -->