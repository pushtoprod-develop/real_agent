# Database design

The following schema is planned for Supabase integration. Phase 1 reads TypeScript fixtures.

| Table                       | Relationships and constraints                                                                                           |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| agencies                    | UUID primary key and unique slug                                                                                        |
| profiles                    | Auth user as primary key                                                                                                |
| agency_members              | Agency and user foreign keys, one agency per user, admin or agent role                                                  |
| agency_invitations          | Agency reference, normalised email, one pending invitation per agency and address, accepted, revoked or declined status |
| properties                  | Agency and creator references, positive integer INR, validated type and availability, archive timestamp                 |
| property_images             | Composite agency and property reference, storage path and display order                                                 |
| customers                   | Agency and creator references, validated status, archive timestamp                                                      |
| customer_requirements       | Composite agency and customer reference, validated transaction, positive maximum and valid budget range                 |
| requirement_localities      | Composite agency and requirement reference, unique normalised locality per requirement                                  |
| requirement_bhk_preferences | Composite agency and requirement reference, unique positive BHK per requirement                                         |

Use UUIDs, UTC timestamps and composite references to preserve agency consistency. Index membership lookups, agency-scoped inventory eligibility filters, active customer lists and foreign keys. Derive match scores when requested.

Enable RLS on tenant-owned tables and private storage. Verify membership on reads and writes and reserve team management for agency admins. Create agency and initial admin membership atomically. Test with two independent agencies and validate signed image access before handling real data.

## Phase 2 property model

The demo model uses UUIDs for listing and agency identifiers, ISO UTC timestamps, explicit transaction, property and availability enums, and positive safe integers for INR prices. Keep `land_area_sqft` separate from `carpet_area_sqft` in the future PostgreSQL schema so plot measurements keep their meaning. Residential listings require an integer BHK from 1 to 20. Offices and shops may have furnishing, while plots and warehouses omit it. Empty optional text is normalised and owner phones accept Indian mobile or international format.

Archive and restore update `archived_at` and `updated_at`. Availability remains independent, and archived listings must be restored before editing. Image placeholders carry display metadata only.

## Customer and requirement model

Customer identity has its own immutable UUID and agency reference. Requirements have independent UUIDs and composite agency/customer ownership. The prototype supports one active requirement in the UI and stores requirements as an independent collection. A future partial unique index on agency and customer for active requirements can enforce that invariant. Keep requirements when customers are archived and exclude archived customers from matching until restored.

Locality preferences use case and whitespace normalisation and BHK preferences use unique integers. Store optional minimum and required maximum budgets as positive integer rupees. Use `minimum_land_area_sqft` for plots and `minimum_carpet_area_sqft` for buildings.

## Permanent customer deletion

Only an agency admin can delete a customer, and only after archiving them. The browser-facing `delete_customer_permanently(target_customer)` function checks both and removes the shortlist, requirements and customer in one transaction. Direct table deletes remain revoked. `customer_deletions` records the agency, the admin and the time, and nothing about the customer; only that agency's admin can read it. Any new table holding customer data must reference `customers` with `on delete cascade`. Deleted data remains in database backups until they expire.

## Follow-ups

`follow_ups` holds a customer's next follow-up and the completed ones as history; a partial unique index allows one open row per customer. Members read their agency's rows and write only through `save_follow_up` (add or move) and `complete_follow_up` (result plus optional next date, in one transaction). Both refuse archived customers. `due_date` and `due_time` are India calendar values; the app computes "today" in `Asia/Kolkata`. The assignee must be a current member: removing an agent sets it to null. Deleting a customer cascades.

## Site visits

`site_visits` holds one row per booked slot. A row with no `outcome` is scheduled. Members read their agency's rows and write only through `book_site_visit` and `record_site_visit`. Recording `RESCHEDULED` also books the new slot in the same transaction. Overlapping visits are allowed; the app only warns. Removing an agent sets `agent_id` to null, and deleting a customer cascades. The customer-facing confirmation uses only the property title, locality and city.

## Security events

`security_events` records who started an import or invitation, for which agency and when. It never holds customer data. A row means the attempt was allowed, not that it finished. Server code calls `record_security_event(actor, agency, event_action)` with the server key before the action. The function requires an agency admin, limits each agency per hour (20 imports, 20 invitations) and raises `PT429` over the limit. The action stops if the event cannot be recorded. Clients cannot read or write the table, and the server key can only read it directly. The function and table still accept `EXPORT` because the log holds entries from the removed data export; no code records it now.

Customer data is not hashed, because agents must read and call the numbers. Supabase encrypts the hosted database at rest. Encrypt individual fields before storing identity or bank details.
