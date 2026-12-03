<!-- coderabbit-ai-generated:v1 -->

# Corporate portal operations

Use Node 24 and the committed npm lockfile. Install with `npm ci`. Run `npm run lint`, `npm run build`, `npm run typecheck`, then `npm test`. The smoke suite starts a separate local server and SQLite database and uses random disposable credentials. Start the built site with `npm start`.

## Data and accounts

Set DATABASE_URL to a private, persistent SQLite file path, e.g. file:/srv/tgoi/data/site.db. Keep the database, WAL files and backups outside public assets. Migrations create a SQLite snapshot before changing an existing database. Stop all writers before restoring a backup. Keep encrypted off-site backups and set a retention policy for enquiries, applications and migration snapshots. Media assets require persistent storage at public/uploads. A stock Vercel Function filesystem is not suitable for either store. Configure and verify durable storage before connecting a production domain.

Set CORPORATE_ACCESS_CODE using your secret manager. Set NEXT_PUBLIC_SITE_URL to the verified production origin. Do not deploy template credentials. Start the app and visit the home page once to initialize a new database. Run the following operator commands from the same checkout using the same DATABASE_URL. Pipe the new password from a secret manager over stdin; never use a command-line password. Each executive must have their own identity.

    node scripts/corporate-account.mjs create EMAIL USERNAME FOUNDER "Display name"
    node scripts/corporate-account.mjs create EMAIL USERNAME CHAIRMAN "Display name"
    node scripts/corporate-account.mjs create EMAIL USERNAME CEO_MD "Display name"
    node scripts/corporate-account.mjs reset EMAIL

The reset command is for an authorized operator after independent identity verification. Reset revokes all sessions of the account. There is no public registration. Roles and allowed modules are declared in lib/auth/permissions.ts.

## Publishing

Use Corporate Dashboard to maintain division profiles, publish editorial content, post vacancies, and manage applications and enquiries. Use the Media library for public images only. Editorial text supports paragraph breaks, headings beginning with two hash signs and bold spans. Upload only verified logos and photographs; the architectural homepage photograph illustrates the site and does not identify a group office. Publish names, messages, jobs, addresses and achievements only after corporate approval. Résumés are UTF-8 plain text, up to 200 KB, stored privately and downloaded through the protected recruitment route.
