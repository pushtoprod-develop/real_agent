# Propvia

**Manage. Match. Close.** Propvia is a workspace for independent real estate agents and small agencies. Authenticated workspaces start with an empty inventory and customer list; fictional fixtures are kept only for automated tests and the recording scripts.

## Local development

Use Node.js 22.13 or newer and npm. Next.js App Router, React, strict TypeScript, Tailwind CSS, shadcn/ui, Geist and Lucide power the frontend. Vitest, React Testing Library and Playwright cover the foundation.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. The application requires Supabase configuration for authenticated agency workspaces; use `.env.example` for the required variables.

To test from a phone on the same Wi-Fi, open the host computer's LAN address
(for example `http://192.168.29.242:3000`). `npm run dev` binds to the LAN
interface and allows the current development HMR origin. If the router assigns
a different address, set `NEXT_ALLOWED_DEV_ORIGINS` to a comma-separated list
of allowed hostnames/IPs before starting the server.

## Checks

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser suite starts the built app on port 3100 and checks desktop and mobile navigation. Use `npm run start` to run the production build locally.

## Deployment

The intended hosting target is Vercel with the Next.js preset. Supabase authentication, agency isolation and storage policies must pass security tests before onboarding real users. See the [development plan](docs/DEVELOPMENT_PLAN.md).

## Try the property inventory

1. Open **Properties**, select **Add Property**, and enter a fictional title, locality, BHK and sale price. Save and return to inventory.
2. Search for the property, open its details, edit the price, and refresh. Try switching Sale to Rent to confirm that the form asks for a new amount.
3. Archive the property from its details and confirm. Check that it disappears from **Active** and that the dashboard count decreases.
4. Find it in **Archived**, restore it, and check the active list and dashboard again. On mobile, open **Filters** to use the filter sheet.

Use fictional information in staging. Production agency workspaces use authenticated Supabase persistence.

## Try the customer-to-matching workflow

1. Add an available 2 BHK flat for sale in Wakad, Pune at ₹78 Lakh with 850 sq ft of carpet area.
2. In **Customers → Add Customer**, enter a fictional contact such as `+1 202 555 0194`. Choose Buy and Flat, select Wakad and Baner, select 2 BHK, and enter a maximum purchase budget of ₹85 Lakh and minimum carpet area of 850 sq ft.
3. Select **Save & Find Matches**. The new listing should show **Exact match** with its criterion explanations.
4. Shortlist listings, choose **Prepare WhatsApp Message**, and review or copy the draft. Fictional recipients open a draft without a preselected contact.
5. Refresh to verify the saved customer and listing. Lower the budget to ₹70 Lakh or reserve the listing and confirm it is excluded from matching.

Use the authenticated workspace for customer and listing data. See [matching rules](docs/MATCHING_ENGINE.md).

## Pricing and billing

Open `/pricing` to compare planned monthly and annual pricing. Set `BILLING_CONTACT_EMAIL` before running the app to show email links for agency enquiries. The app does not collect payments; activation remains a reviewed operational step. See the [billing architecture](docs/BILLING_ARCHITECTURE.md) and [P0 launch readiness](docs/P0_LAUNCH_READINESS.md).

## Supabase integration draft

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and the server-only `SUPABASE_SECRET_KEY` for the draft authenticated workspace. Apply all migrations in `supabase/migrations` to a test Supabase project in order. Agency creation starts a seven-day trial immediately. Never expose the secret key in client code.

With Supabase configured, property and customer screens use validated, agency-scoped database repositories; without it, they use isolated browser demo storage. Persistent shortlists, private image Storage, profile settings and owner-only JSON export are implemented. Live email delivery, current-JWT isolation, paid activation, distributed rate limiting and backup/restore remain launch gates; see [P0 launch readiness](docs/P0_LAUNCH_READINESS.md) and [staging verification](docs/SUPABASE_STAGING.md). Do not onboard real customers until those gates are verified.

## Release Candidate 1 status

The MVP is feature-frozen for RC1. The current recommendation is **CONDITIONAL**
for restricted demonstrations and staging, not paid production onboarding. Local
automated checks pass, while real email delivery, current-JWT isolation,
subscription lifecycle rehearsal, distributed rate limiting, backup/Storage
restore, scale measurements and physical-device checks remain external launch
gates. See the [RC1 verification log](docs/RELEASE_CANDIDATE_RC1.md).
