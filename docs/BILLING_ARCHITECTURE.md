# Billing architecture

## Implemented

`src/features/billing` owns the public plan catalogue, integer INR paise formatting, trial and renewal calculations, access policy and exact revenue calculations. The policy takes a trusted subscription snapshot and explicit clock. It is tested as domain logic and currently makes no access decisions for application requests. The public pricing route consumes only plan display data.

## Production prerequisites

The current draft includes Supabase Auth integration, agency membership, tenant-scoped business data, RLS policies, validated server-side repositories and database-side trial/grace mutation boundaries. Local PostgreSQL tests use emulated Auth; a trusted platform administrator identity, current-JWT isolation evidence and operational recovery checks remain pending. [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)

## Proposed tables and boundaries

| Table                                                    | Integrity requirements                                                                                                                                                    |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `subscription_plans`, `plan_prices`, `plan_entitlements` | Stable unique plan codes, explicit availability, currency and billing interval, versioned price rows and nullable usage limits                                            |
| `subscriptions`                                          | Agency and price foreign keys, agreed price in paise, UTC period and grace boundaries, calendar billing anchor, cancellation and provider fields, and guarded transitions |
| `payments`                                               | Composite agency/subscription reference, unique normalised provider/reference, verified actor and time, append-only verification history, optional external provider ID   |
| `subscription_events`                                    | Append-only actor, reason, agency, subscription, state change and timestamp                                                                                               |
| `founding_customer_allocations`                          | Unique agency and subscription, immutable allocation slots constrained to 1–10, introductory price end                                                                    |
| `billing_requests` and service quotations                | Agency owner requests and their review state, non-recurring amounts reported separately                                                                                   |

Use agency-scoped composite foreign keys, explicit constraints and indexes. Serialize agency subscription writes, enforce a one-trial-ever invariant, and reject overlapping paid coverage. Allocate founding slots inside the same transaction that assigns the entitlement. Use a unique slot constraint so concurrent allocations cannot exceed ten. Preserve historical agreed prices and payment snapshots.

Owners can read their own billing records through RLS. Agents may read only a minimal subscription access summary as needed for UX. Subscription and payment mutations require trusted transactions. Platform administrators use a separately provisioned server-side role. Restrictive business mutation policies must enforce the paid or trial window even on direct authenticated database calls. Keep authorised business reads and export scoped to the agency; after grace, block normal workspace routes while retaining owner export, and deny both for suspended accounts.

## Revenue

MRR uses the agreed price of currently active paid periods, including cancellations through the period end. It excludes trials, past-due and expired periods, fully refunded current periods, and services. Annual prices contribute one twelfth. The implementation accumulates exact twelfths of a paise and rounds reported MRR half up once. ARR uses the unrounded MRR times 12 and is an annualised run rate.

Cash reporting totals verified, non-refunded receipts by received date within a half-open reporting window. Subscription and one-time service totals are separate. The current model treats a refunded payment as excluded in full. A production refund ledger must represent partial refunds and any reconciliation requirements.

## Integration draft

The first migration introduces agency membership, subscription trial records, owner-only subscription reads, and idempotent owner billing requests. Agency creation uses an authenticated database function and creates the owner, seven-day trial and event in one transaction. The account and billing pages use a Supabase SSR client and authenticated claims.

The protected platform-admin migration adds `platform_admins`, `manual_payments`,
admin-only billing request listing, exact price/reference verification, renewal
period extension, cancellation/suspension/reactivation actions and append-only
subscription events. Provisioning and live two-agency/payment tests remain
operational launch gates; see [admin operations](ADMIN_OPERATIONS.md).

A temporary local PostgreSQL 15 instance with an emulated `auth.uid()` passed initial trial, duplicate request, cross-agency and expired-write checks. This is not a substitute for current Supabase Auth tests. Validated property/customer adapters, private image Storage, persistent shortlists and owner export are implemented. Real-JWT image/shortlist isolation, verified payment activation and operational recovery remain required. The trial clock starts when an agency is created. Deploy this foundation only after the full workflow and security checks are complete.
