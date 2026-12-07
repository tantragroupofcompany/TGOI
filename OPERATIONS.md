<!-- coderabbit-ai-generated:v1 -->

# Corporate portal operations

Use Node 24 and the committed npm lockfile. Install with `npm ci`. Run `npm run lint`, `npm run build`, `npm run typecheck`, then `npm test`. The smoke suite starts a separate local server and SQLite database and uses random disposable credentials. Start the built site with `npm start`.

## Data and accounts

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:6b430f3d9be43a3b1e02436a9a74177df80ae2f51c64cf2fff257d28ed173d71 -->

For local SQLite use a private database path and keep backups outside public assets. For Vercel production use managed PostgreSQL and private S3-compatible object storage. Follow [the cutover runbook](CUTOVER.md) to preserve existing records and files, verify backups and provision the correct deployment.

<!-- /coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:3bd76926a8d1a22f5bc0b34cef5cbcc09a18e224dfec16f64a972b031a54d691 -->

Set CORPORATE_ACCESS_CODE using your secret manager. Set NEXT_PUBLIC_SITE_URL to the verified production origin. Do not deploy template credentials. For production, follow the distinct installation or populated-database upgrade in CUTOVER.md and the target pin, verified TLS and operator preflight in LAUNCH.md. Startup never installs the PostgreSQL production schema. Run the following operator commands from the same checkout using the same DATABASE_URL. Pipe the new password from a secret manager over stdin; never use a command-line password. Each executive must have their own identity.

<!-- /coderabbit-ai-generated:v1 -->

    node scripts/corporate-account.mjs create EMAIL USERNAME FOUNDER "Display name"
    node scripts/corporate-account.mjs create EMAIL USERNAME CHAIRMAN "Display name"
    node scripts/corporate-account.mjs create EMAIL USERNAME CEO_MD "Display name"
    node scripts/corporate-account.mjs reset EMAIL

The reset command is for an authorized operator after independent identity verification. Reset revokes all sessions of the account. There is no public registration. Roles and allowed modules are declared in lib/auth/permissions.ts.

## Publishing

Use Corporate Dashboard to maintain division profiles, publish editorial content, post vacancies, and manage applications and enquiries. Use the Media library for public images only. Editorial text supports paragraph breaks, headings beginning with two hash signs and bold spans. Upload only verified logos and photographs; the architectural homepage photograph illustrates the site and does not identify a group office. Publish names, messages, jobs, addresses and achievements only after corporate approval. Résumés are UTF-8 plain text, up to 200 KB, stored privately and downloaded through the protected recruitment route.
