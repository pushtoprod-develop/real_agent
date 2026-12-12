# Subscription model

Propvia bills the agency account. Members receive access through verified agency membership. The public catalogue is implemented. Account creation, billing persistence and subscription enforcement depend on the secure backend.

## Lifecycle rules

- Start one 7-day trial per eligible agency at successful agency creation, without collecting payment. In production, write trial timestamps in the same transaction as agency creation using database time.
- Trial and paid access use an exclusive end timestamp. Application writes stop at the boundary even if housekeeping has yet to change the stored status.
- Active subscriptions and cancellations at period end retain their agreed features until paid access ends. Past-due or expired subscriptions have three days of read-only grace; after grace, normal workspace routes are blocked and the owner can use the authenticated JSON export. Suspension blocks normal access and export.
- Early renewals extend the current paid end. A renewal after expiry starts at verification time and establishes a new calendar anchor. Billing uses calendar months or years in UTC. Short months clip the billing day and subsequent periods reuse the original anchor.
- Founding pricing applies to ten approved agencies at most and lasts 12 months from activation. Disclose renewal pricing and record agreement before activation. At the end of the offer, require approval of the next price before collecting payment for a new period.
- Cancellation stops future renewal. It does not delete data or initiate a refund. Existing agency data stays tenant-isolated.

These are proposed operating terms pending business and legal review. Agencies retain their business data, and Propvia retains its shared application code. Data retention and deletion windows, export format, refund policy, support expectations and notice periods need sign-off before publication. Expiry never triggers deletion. The authenticated workspace has a seven-day trial and owner-only JSON export; payment collection and paid activation remain disabled pending the launch gates.
