# Architecture

Realty Workspace is a modular monolith. App Router route groups provide the landing and workspace layouts. Routes render Server Components by default. The workspace shell is a Client Component because it needs pathname, sidebar state and interactive Radix controls. Server-rendered page children are passed to the shell.

`src/components/layout` holds reusable navigation and page structure. `src/components/ui` holds shadcn primitives. `src/features/dashboard` owns the overview aggregation and demo presentation. `tests/fixtures` supplies fictional records for automated tests. Future property and customer features will own their schemas and data access. The matching engine will remain pure TypeScript.

Phase 5 will use Supabase Auth, server-side session and membership checks, and database RLS. Agency scope must come from authenticated membership. Use database filters before ranking candidates and add TanStack Query where client-side asynchronous server state benefits from it.

## Property inventory

`src/features/properties` owns validation, the property model, pure querying and formatting helpers, and inventory views. The asynchronous `PropertyRepository` contract exposes list, detail, create, update, archive, restore and statistics operations. Route entry points remain Server Components. Client components read the repository after mount, so prerendering never accesses localStorage.

The browser adapter validates the versioned `propvia:properties:v1` payload on reads and validates mutations before saving. An empty key starts an empty inventory. Existing sample records from earlier releases are removed by their original IDs on load. An unsupported or corrupt payload stays intact until the user confirms a reset. Storage failures surface in the UI. Repository writes refresh subscribed screens in the same tab and native storage events refresh other tabs.

## Customer requirements and matching

The asynchronous `CustomerRepository` exposes list, detail, create, update, archive, restore, active requirement, requirement update and statistics. Customers and requirements have independent IDs and timestamps. The demo adapter commits both collections in one versioned localStorage write. It checks agency ownership, references, uniqueness and at most one active requirement per customer before using saved data. Browsers with Web Locks serialise writes from cooperating tabs.

Both repositories publish changes to subscribed views, including updates in another tab. The matching page, customer directory, details and dashboard all derive counts from the same pure engine. The views recompute when the loaded properties or customers change. See [matching rules](MATCHING_ENGINE.md) for eligibility, scoring, ordering and the PostgreSQL filtering plan.

## Agencies and team

A user without a membership creates an agency and becomes its `ADMIN`. Admins invite agents by email: the `invite_agent` database function records a pending invitation, then a server action asks Supabase Auth to send the invitation email. The email links to `/auth/confirm`, which verifies the token on the server. `/account` then lists the open invitations for the user's verified email. Nothing is joined automatically: `accept_agency_invitation` joins the chosen agency as an `AGENT`, and `decline_agency_invitation` dismisses one. Several agencies can invite the same address. Members have identical access to every feature; admins additionally manage the team and export agency data. Database policies check membership only.
