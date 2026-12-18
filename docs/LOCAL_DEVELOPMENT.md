# Local development

Use Node 22.13+ (CI uses 24), npm, a local Docker engine, and Supabase CLI 2.117.0. On macOS, start Docker Desktop or run `colima start`. Confirm Docker is using your local Unix socket.

1. Run `npm ci`. Run `npm run db:start` from the repository root.
2. Create `.env.local` from `.env.example`. If your existing `.env.local` is reserved for another environment, use `.env.development.local` for these local values. Next loads that file first in development. Use `npm run db:status` to read the local publishable and secret keys. The legacy `anon` and `service_role` keys also work. Keep the secret server-side. Leave hosted project references empty.
3. For browser authentication, create a Google Web OAuth client for local testing. Register `http://127.0.0.1:54321/auth/v1/callback` with Google. Export `GOOGLE_OAUTH_CLIENT_ID` and `GOOGLE_OAUTH_CLIENT_SECRET` in the shell that starts Supabase. If the stack is already up, run `npm run db:stop` and `npm run db:start` to apply the provider settings.
4. Run `npm run dev` and open the exact `APP_URL`, normally http://localhost:3000. Choose **Continue with Google** and sign in with a Google OAuth test user. Create a fictional agency and verify property upload and agency isolation with a second test user. Studio is at http://localhost:54323.
5. Work on a `feature/*` branch based on `develop`. Add a new migration for schema changes, apply it locally, regenerate types, implement app changes and run the checks in the README before opening a PR to `develop`.
6. Run `npm run db:stop` when finished. It retains local data.

## Seed scenarios

Run `npm run db:seed:local` for database fixtures. These fictional identities support direct SQL checks. Browser sign-in uses Google test users. The seeded agency has fictional inventory, a customer, a requirement and a persistent shortlist.

| Account                   | Scenario                                                       |
| ------------------------- | -------------------------------------------------------------- |
| `admin@propvia.example`   | Admin of Fictional Realty                                      |
| `agent@propvia.example`   | Agent who joined Fictional Realty through an invitation        |
| `newuser@propvia.example` | Signed-in user without an agency, for the agency creation flow |

To try invitations in the browser, sign in as an agency admin, open **Settings → Team** and invite an address. Local invitation emails appear in the inbox at http://localhost:54324. The seed is transactional and skips existing fixture accounts.

## Commands

| Command                     | Effect                                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------- |
| `npm run db:start`          | Start the full local Supabase stack                                                               |
| `npm run db:start:postgres` | Start only local Postgres for SQL checks and type generation                                      |
| `npm run db:stop`           | Stop local services and retain data                                                               |
| `npm run db:status`         | Show local endpoints and keys                                                                     |
| `npm run db:reset:local`    | Erase the local database and replay migrations                                                    |
| `npm run db:seed:local`     | Insert fictional accounts and records into the local database                                     |
| `npm run db:seed:dummy`     | Add 50 properties and 10 customers to each local agency with fewer than 5 of each (safe to rerun) |
| `npm run db:types`          | Regenerate and format public TypeScript database types                                            |
| `npm run db:test`           | Run transactional SQL authorization tests in the local container                                  |
| `npm run db:diff`           | Inspect differences between local migrations and the local database                               |

Use the npm commands even if this checkout has been linked to a hosted project. They run the CLI with an isolated copy of the local configuration and migrations, so the CLI cannot inherit image versions from the old link. If an image registry is unavailable, `npm run db:start:postgres` still supports SQL verification and type generation. Auth, HTTP repositories, Storage uploads and email require the full stack.

For mobile LAN UI checks set `NEXT_ALLOWED_DEV_ORIGINS` to the phone-visible host address before running `npm run dev`. Keep the server-to-Supabase connection on loopback. Complete Google OAuth on the development host using the canonical loopback origin. Keep LAN access on a trusted development network.

For an isolated browser demo set `APP_ENV=local` and `NEXT_PUBLIC_WORKSPACE_MODE=demo`, and clear the URL and both keys. Playwright builds an isolated app on port 3100 with synthetic loopback keys for public routes and anonymous access checks.
