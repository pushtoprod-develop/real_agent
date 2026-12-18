# Product requirements

Realty Workspace serves Indian independent real estate agents, brokers and small agencies. Its MVP helps agents maintain inventory, capture requirements, match properties and prepare WhatsApp messages in under 30 seconds once records are entered.

## MVP workflow

- Manage and archive property inventory. Search, filter and sort active listings.
- Store customers separately from their requirements. Support multiple localities and BHK preferences.
- Match available, unarchived properties within the same agency, transaction type, property type, city and maximum budget. Score eligible records with explainable weighted criteria and normalise optional preferences.
- Shortlist results and copy or open a prefilled WhatsApp message. Keep owner contacts and internal notes private.
- Use whole INR rupees in storage and format prices for Indian readers.

## Acceptance

The workflow works on desktop and mobile, validates inputs, persists changes, and ranks results consistently. Production users authenticate and tenant isolation is covered by security tests. Build, lint, type checking and the relevant tests pass.

Phase 1 provides an accessible demo shell and fictional overview. Public catalogues, billing, advanced analytics, native apps, PWA, AI and WhatsApp Business API integration belong beyond the initial MVP.

## Phase 2 inventory

Agents can add and edit fictional listings, view details, and archive or restore listings with confirmation. Search covers titles, societies, cities and localities. Inventory supports combined filters, stable sorting and pagination. Active totals exclude archived records while counting closed listings that are still in active inventory. Owner contacts and internal notes appear in the private information section of property details. The demo persists changes after refresh.

## Phases 3 and 4 customer-to-sharing workflow

Agents can create and update customers and requirements, find customers by contact or status, and view match coverage. Match results show why an eligible listing aligns with the requirement. Agents can select multiple results and preview a WhatsApp draft that uses only approved listing fields. Demo records persist across refreshes and shortlists are temporary.

## Subscription monetisation

The public pricing page explains Professional pricing, invitation-only Founding pricing and the planned Agency plan. The agency will be the billing account after production registration, with a 7-day trial and manual payment verification before paid access. See [pricing](PRICING.md) and [subscription terms](SUBSCRIPTION_MODEL.md).
