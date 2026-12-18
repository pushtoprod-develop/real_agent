# Realty Workspace

**Manage. Match. Close.** Realty Workspace is a workspace for independent real estate agents and small agencies. Authenticated workspaces start with an empty inventory and customer list; fictional fixtures are available for local testing and demos.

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

Realty Workspace has two environments: `local` (local Supabase) and `prod` (one hosted project). See [Environment setup](docs/ENVIRONMENT_SETUP.md), [Database migrations](docs/DATABASE_MIGRATIONS.md), and the [Deployment checklist](docs/DEPLOYMENT.md).

## Try the property inventory

1. Open **Properties**, select **Add Property**, and enter a fictional title, locality, BHK and sale price. Save and return to inventory.
2. Search for the property, open its details, edit the price, and refresh. Try switching Sale to Rent to confirm that the form asks for a new amount.
3. Archive the property from its details and confirm. Check that it disappears from **Active** and that the dashboard count decreases.
4. Find it in **Archived**, restore it, and check the active list and dashboard again. On mobile, open **Filters** to use the filter sheet.

Use fictional information in development. Production agency workspaces use authenticated Supabase persistence.

## Try the customer-to-matching workflow

1. Add an available 2 BHK flat for sale in Wakad, Pune at ₹78 Lakh with 850 sq ft of carpet area.
2. In **Customers → Add Customer**, enter a fictional contact such as `+1 202 555 0194`. Choose Buy and Flat, select Wakad and Baner, select 2 BHK, and enter a maximum purchase budget of ₹85 Lakh and minimum carpet area of 850 sq ft.
3. Select **Save & Find Matches**. The new listing should show **Exact match** with its criterion explanations.
4. Shortlist listings, choose **Prepare WhatsApp Message**, and review or copy the draft. Fictional recipients open a draft without a preselected contact.
5. Refresh to verify the saved customer and listing. Lower the budget to ₹70 Lakh or reserve the listing and confirm it is excluded from matching.

Use the authenticated workspace for customer and listing data. See [matching rules](docs/MATCHING_ENGINE.md).

## Agencies and team

A signed-in user without an agency creates one and becomes its admin. The admin invites agents by email from **Settings → Team**. Supabase Auth sends the invitation, and the invited address joins the agency as an agent on sign-in. Every agent has access to all workspace features. Only the admin invites and removes agents or downloads the agency export.
