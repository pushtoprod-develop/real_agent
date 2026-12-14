# Propvia development chunks

Use these 16 chunks to develop, verify, fix, or extend Propvia. Each chunk has a testable outcome.

| #   | Development chunk                         | Done when                                                                                                                              |
| --- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Local development setup**               | A developer can start Next.js and Supabase, apply migrations, and load fictional data.                                                 |
| 2   | **Google sign-in and registration**       | A new user can complete Google OAuth. A returning user can sign in and recover their existing session and agency membership.           |
| 3   | **Agency onboarding and profile**         | A new user can create an agency, start a seven-day trial, and update their agent profile.                                              |
| 4   | **Workspace shell**                       | An agent can navigate on desktop and mobile, see their agency identity, and sign out.                                                  |
| 5   | **Add and view a property**               | An agent can save a validated sale or rental listing and reopen its details.                                                           |
| 6   | **Manage inventory**                      | An agent can search, filter, sort, edit, archive, and restore listings.                                                                |
| 7   | **Manage property images**                | An agent can upload, view, and remove images. A second agency cannot access them.                                                      |
| 8   | **Add a customer and requirement**        | A customer and their buying or rental requirements save together.                                                                      |
| 9   | **Manage customers**                      | An agent can find an enquiry, update its status or requirement, and archive or restore it.                                             |
| 10  | **Match properties to requirements**      | The app returns ranked matches with clear reasons and excludes ineligible listings.                                                    |
| 11  | **Save shortlists and share drafts**      | An agent can reopen a saved shortlist and prepare a WhatsApp draft that excludes private owner details and internal notes.             |
| 12  | **Dashboard**                             | The dashboard reflects changes to inventory, customers, and matches.                                                                   |
| 13  | **Pricing and owner billing**             | An owner can view pricing and subscription status and submit a billing request.                                                        |
| 14  | **Manual payment and subscription rules** | An admin can verify a payment and activate or renew access. Trial, paid, grace, expiry, and suspension rules behave as expected.       |
| 15  | **Owner export and access checks**        | Eligible owners can export their agency data, including archived records. Cross-agency requests are denied.                            |
| 16  | **Staging and production release**        | The reviewed migration and app build pass staging verification. Production has an approved release, backup evidence, and smoke checks. |

## Current priority

Start with chunk 2. Local setup is already in place, and Google OAuth is the current blocker for browser sign-in.

Once it works, verify the full agent workflow in staging. Sign in, create an agency, add a property, add a customer, find a match, save a shortlist, and prepare a WhatsApp draft. Verify billing and export as separate workflows.
