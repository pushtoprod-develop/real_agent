# Propvia Release Candidate 1 (RC1) Verification

Verification date: 12 December 2026  
Target project: Supabase dmbubncnlwhlumzftogk (realEstate)  
Decision: **CONDITIONAL** — suitable for restricted demonstrations and staging only; **NO-GO for paid production onboarding**.

## Feature freeze

The MVP feature set is frozen for RC1. Existing decisions are preserved:

- seven-day trial;
- three-day grace period;
- read-only and export-only access boundaries;
- manual payment verification;
- agency-scoped Supabase RLS;
- private property images;
- persistent shortlists; and
- existing responsive dark-theme layouts.

No new business modules or payment-provider integrations were introduced during this verification.

## Verified implementation

| Area                                                        | Implementation status | Verification status                                                                      |
| ----------------------------------------------------------- | --------------------- | ---------------------------------------------------------------------------------------- |
| Agency-specific properties, customers and matching          | Complete              | Local and prior hosted staging evidence                                                  |
| Trial, grace, read-only, export-only and blocked boundaries | Complete              | Automated policy tests; live timestamp rehearsal still required                          |
| Property images and private Storage                         | Complete              | Local code/schema review; latest live upload/delete rehearsal pending                    |
| Persistent shortlists                                       | Complete              | Local tests; latest live two-session rehearsal pending                                   |
| Agent profile/contact settings                              | Complete              | Local tests and prior browser verification                                               |
| Manual billing requests and protected admin actions         | Complete              | Code/schema review; provisioned-admin live rehearsal pending                             |
| Owner-only export                                           | Complete              | Local authorization coverage; live post-grace proof pending                              |
| Auth callback, recovery and session expiry flows            | Complete              | Local route and component coverage; mailbox delivery pending                             |
| Responsive/offline/slow-network UX                          | Complete              | Desktop/mobile Playwright coverage for public/auth gates; physical-device review pending |

## Hosted Supabase evidence

- Project status: ACTIVE_HEALTHY, Postgres 17.12.
- Remote migration history contains 16 migrations through three_day_grace_period.
- Public tenant tables have RLS enabled.
- Health Advisor: no findings.
- Security Advisor findings:
  - 4 intentional RLS-enabled-without-policy informational findings for deny-by-default audit/admin tables.
  - 10 authenticated SECURITY DEFINER RPC warnings. These are documented application entry points and each performs actor, membership or administrator checks.
  - Leaked-password protection is disabled. This remains a launch blocker requiring Supabase Auth settings access.
- Performance Advisor findings: 17 unindexed foreign keys and 3 unused indexes. These are informational at current scale; representative dataset measurements are still required.

## Automated verification

| Command              | Result                                            |
| -------------------- | ------------------------------------------------- |
| npm run format:check | PASS                                              |
| npm run typecheck    | PASS                                              |
| npm test -- --run    | PASS — 52 tests across 13 files                   |
| npm run lint         | PASS — 0 errors, 6 existing warnings              |
| npm run build        | PASS                                              |
| npm run test:e2e     | PASS — 4 tests; 6 staging-dependent tests skipped |

The skipped Playwright tests require an authenticated, controlled staging workspace and are not treated as passed.

## Remaining launch blockers

1. Enable leaked-password protection and re-run the Security Advisor.
2. Observe real confirmation and recovery emails in a controlled mailbox.
3. Run two current authenticated JWT sessions through direct REST, RPC and Storage cross-agency tests.
4. Verify trial, grace, export-only, paid, renewal, cancellation and suspension transitions with fictional records.
5. Provision a verified platform administrator and run payment activation, duplicate, concurrent and unauthorized-operation tests.
6. Add deployment-level distributed rate limiting for authentication, recovery, export, image and billing operations.
7. Complete an isolated database and Storage restore rehearsal.
8. Record 100/1,000-property and 100-customer performance measurements.
9. Complete Android, iPhone and WhatsApp Web checks without sending a message.
10. Verify production redirect URLs, HTTPS/domain configuration, monitoring, logging and rollback procedures.

## Commercial documentation

Draft owner/legal review is still required for privacy, terms of service, subscription terms, cancellation/refunds, retention, account deletion and support expectations. Automatic permanent deletion remains disabled.

## Recommendation

**CONDITIONAL** for restricted demos, internal QA and controlled staging.  
**NO-GO** for accepting paid agencies until the blockers above have recorded evidence.
