# Propvia

**Manage. Match. Close.** Propvia is a workspace for independent real estate agents and small agencies. Authenticated workspaces start with an empty inventory and customer list; fictional fixtures are available for local testing and demos.

## Local development

Use Node.js 22.13 or newer, Docker and Supabase CLI 2.117.0. Run `npm ci` and `npm run db:start`, then set up `.env.local` with local keys from `npm run db:status`. Run `npm run db:seed:local` and `npm run dev`. Open http://localhost:3000. See [Local development](docs/LOCAL_DEVELOPMENT.md) for exact setup, seed accounts, and commands.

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

The browser suite builds and starts an isolated test app on port 3100 and checks desktop and mobile navigation. Use `npm run start` to run the production build locally.

## Deployment

Use separate Supabase projects for hosted staging and production. See [Environment setup](docs/ENVIRONMENT_SETUP.md), [Database migrations](docs/DATABASE_MIGRATIONS.md), and the [Deployment checklist](docs/DEPLOYMENT.md).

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

## Release Candidate 1 status

The MVP is feature-frozen for RC1. The current recommendation is **CONDITIONAL**
for restricted demonstrations and staging, not paid production onboarding. Local
automated checks pass, while real email delivery, current-JWT isolation,
subscription lifecycle rehearsal, distributed rate limiting, backup/Storage
restore, scale measurements and physical-device checks remain external launch
gates. See the [RC1 verification log](docs/RELEASE_CANDIDATE_RC1.md).
