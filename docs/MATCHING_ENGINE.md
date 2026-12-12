# Matching and WhatsApp drafts

`matchProperties` takes the existing inventory, one active requirement and the selected customer’s identity. It returns ranked listings, criterion explanations, unrounded and displayed scores, and aggregate counts. It reads no browser state.

## Eligibility

The requirement must be valid, active and owned by the same customer and agency. An archived customer is ineligible. A listing must be in that agency, available, unarchived, the same property type and normalised city, and at or below the maximum budget. Buy maps to Sale. Rent compares monthly amounts. The engine does not relax these filters.

## Scoring

| Criterion  | Weight | Earned fraction                                                                                   |
| ---------- | -----: | ------------------------------------------------------------------------------------------------- |
| Locality   |     35 | 1 for an exact normalised locality, otherwise 0                                                   |
| Budget     |     30 | 1 within the range or without a minimum. Below the minimum, price divided by the minimum          |
| BHK        |     20 | 1 for a preferred applicable configuration, otherwise 0                                           |
| Area       |     10 | Property area divided by minimum area, capped at 1. Missing area earns 0. Plots compare land area |
| Furnishing |      5 | 1 for matching preference, otherwise 0                                                            |

Optional and irrelevant preferences contribute neither earned nor applicable weight. Score is earned weight divided by applicable weight times 100. Invalid inputs or non-finite, negative, or zero-total configurations return an empty response with a status. Unknown measurements and furnishing have explicit explanations.

Exact means every applicable preference is fully met. Strong starts at a raw score of 80, partial at 50, and low covers lower scores. Display scores are rounded and non-exact results are capped at 99. Exact results sort first, then raw score descending, price ascending and ID ascending.

For a Pune buyer who wants a flat in Wakad or Baner, 2 BHK, up to ₹85 Lakh and at least 850 sq ft, a ₹78 Lakh Wakad flat with 900 sq ft earns 100%. With 765 sq ft it earns 94 out of 95, displayed as 99%. A fully suitable flat in Hinjawadi earns 60 out of 95, displayed as 63%. A listing over budget is ineligible.

## Sharing

Shortlists keep property IDs in page state and survive result filters. They reset when the customer changes or the page reloads. Current eligibility removes invalid selections and reports the removal. The draft reads an explicit allowlist of title, locality/city, applicable BHK and area, and formatted price. It excludes contacts, exact addresses, internal notes and match scores.

A user can edit, copy or explicitly open a prefilled draft. Fictional reserved numbers get recipient-free links. A valid non-demo number is normalised to international digits. Encoded URLs over 2,000 characters use a copy fallback. If clipboard access is unavailable, the text is selected for manual copying. [WhatsApp click-to-chat format](https://faq.whatsapp.com/5913398998672934/)

## Verification and production path

Unit tests cover eligibility, scoring, ordering, unknown values, draft formatting, and shortlist reconciliation. Component tests exercise filtering, selection and clipboard failures. Browser tests cover sales and rentals, archive and restore, requirement edits, listing status changes and refresh. The browser suite intercepts WhatsApp navigation.

In Phase 5, query the authorised PostgreSQL inventory using mandatory eligibility filters, then score the smaller candidate set using the same domain logic.
