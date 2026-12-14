# Local development

Use Node 22.13+ (CI uses 24), npm, a local Docker engine, and Supabase CLI 2.117.0. On macOS, start Docker Desktop or run `colima start`. Confirm Docker is using your local Unix socket.

1. Run `npm ci`. Run `npm run db:start` from the repository root.
2. Create `.env.local` from `.env.example`. If your existing `.env.local` is reserved for another environment, use `.env.development.local` for these local values. Next loads that file first in development. Use `npm run db:status` to read the local publishable and secret keys. The legacy `anon` and `service_role` keys also work. Keep the secret server-side. Leave hosted project references empty.
3. Run `npm run db:seed:local` and `npm run dev`. Open http://localhost:3000. Studio is at http://localhost:54323 and the email inbox is at http://localhost:54324. Register with a fictional address, open the confirmation email in the local inbox and follow the link. Test reset emails through the same inbox.
4. Use the seeded accounts below or create another fictional agency. Add a property image through the property editor, refresh and verify signed image access. Verify that a second agency cannot see the first agency's image, inventory, customers or shortlists. No image binaries are seeded. Use a small fictional JPG or PNG.
5. Work on a `feature/*` branch based on `develop`. Add a new migration for schema changes, apply it locally, regenerate types, implement app changes and run the checks in the README before opening a PR to `develop`.
6. Run `npm run db:stop` when finished. It retains local data.

## Seed scenarios

Use `Local-Propvia-Only-2026!` for these preconfirmed **local-only** accounts. Each agency has fictional inventory, a customer, a requirement and a persistent shortlist.

| Account                   | Scenario                                                          |
| ------------------------- | ----------------------------------------------------------------- |
| `trial@propvia.example`   | Active seven-day trial and pending manual activation              |
| `paid@propvia.example`    | Active paid Professional subscription and verified manual payment |
| `grace@propvia.example`   | Trial ended within its three-day grace window                     |
| `expired@propvia.example` | Trial and grace elapsed while the stored status remains TRIALING  |
| `export@propvia.example`  | Explicit EXPIRED status and owner export                          |
| `admin@propvia.example`   | Platform billing administrator                                    |

Try edits as trial and paid users, read-only access during grace, export after expiry, and manual billing at `/admin/billing`. Compare two agency accounts in separate browser sessions. The seed is transactional and skips existing fixture accounts. To renew the relative dates, reset your disposable local database and rerun the seed.

## Commands

| Command                     | Effect                                                              |
| --------------------------- | ------------------------------------------------------------------- |
| `npm run db:start`          | Start the full local Supabase stack                                 |
| `npm run db:start:postgres` | Start only local Postgres for SQL checks and type generation        |
| `npm run db:stop`           | Stop local services and retain data                                 |
| `npm run db:status`         | Show local endpoints and keys                                       |
| `npm run db:reset:local`    | Erase the local database and replay migrations                      |
| `npm run db:seed:local`     | Insert fictional accounts and records into the local database       |
| `npm run db:types`          | Regenerate and format public TypeScript database types              |
| `npm run db:test`           | Run transactional SQL authorization tests in the local container    |
| `npm run db:diff`           | Inspect differences between local migrations and the local database |

Use the npm commands even if this checkout has been linked to a hosted project. They run the CLI with an isolated copy of the local configuration and migrations, so the CLI cannot inherit image versions from the old link. If an image registry is unavailable, `npm run db:start:postgres` still supports SQL verification and type generation. Auth, HTTP repositories, Storage uploads and email require the full stack.

For mobile LAN UI checks set `NEXT_ALLOWED_DEV_ORIGINS` to the phone-visible host address before running `npm run dev`. Keep the server-to-Supabase connection on loopback. Confirmation and recovery links use the canonical loopback origin, so open them on the development host. Keep LAN access on a trusted development network.

For an isolated browser demo set `APP_ENV=local` and `NEXT_PUBLIC_WORKSPACE_MODE=demo`, and clear the URL and both keys. Playwright builds an isolated app on port 3100 with synthetic loopback keys for public routes and anonymous access checks.
