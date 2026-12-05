<!-- coderabbit-ai-generated:v1 -->

# Corporate identity and account launch
Follow CUTOVER.md for backup, database import, media and rollback. With writers stopped and a verified backup, run `node scripts/apply-profile.mjs` against the migrated DATABASE_URL. It replaces exact legacy seed values only. Compare all published profiles with corporate records before promotion; preserve manual edits. Upload approved portraits, statements and social links through Corporate Access.

Set a separate private CORPORATE_ACCESS_CODE in server configuration. Deliver it privately to the three executives. Run `node scripts/bootstrap-leadership.mjs` once with the target DATABASE_URL and private JSON on stdin (keys FOUNDER, CEO_MD, CHAIRMAN). Do not place secrets in shell history or the repository. A username collision rolls back the whole batch. The first login requires the temporary password, access code and a replacement password before any session is issued. The operator reset accepts username or email after independent identity verification; supply the replacement password through stdin. The Founder can suspend executive accounts and configure their module permissions in Corporate users.

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:239ab8d806d2fa5eb5144747c847e25a7780950295212dff6f3d88756f5aa34e -->

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:5d580c89acbbc5872da1222432e8577f724ad894fae554b0fd8728693377a447 -->

## Search Console
After deploying, verify that the apex serves HTTPS directly and the sitemap lists all seven public URLs. In [Google Search Console](https://search.google.com/search-console), add a Domain property for tantragroupofindustries.online. Copy Google's unique verification TXT value into a new GoDaddy record; preserve existing records and nameservers. Select Verify and keep the record. In Sitemaps submit https://tantragroupofindustries.online/sitemap.xml and monitor processing. Inspect the homepage and other canonical URLs. Submission does not guarantee indexing or rankings. See [Google ownership verification](https://support.google.com/webmasters/answer/9008080) and [sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).

<!-- /coderabbit-ai-generated:v1 -->


<!-- /coderabbit-ai-generated:v1 -->