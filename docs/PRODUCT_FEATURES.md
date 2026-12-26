# Realty Workspace: product features

**Manage. Match. Close.** Realty Workspace is a mobile-first workspace for independent real estate agents and small agencies in India. It keeps listings and buyer or tenant requirements in one place, matches them automatically, and turns the best matches into a WhatsApp message.

This page is for marketing and pricing. Every item below exists in the product today. The "What is not included yet" section lists what must not be promised.

## At a glance

| Area                     | What the agency gets                                                                            |
| ------------------------ | ----------------------------------------------------------------------------------------------- |
| Property inventory       | One searchable list of every sale and rental listing, with photos and status                    |
| Customer requirements    | Each buyer or tenant with their budget, localities and preferences, and a lead pipeline         |
| Property matching        | Ranked, explained matches between a customer and the inventory                                  |
| WhatsApp sharing         | A ready-to-send message for shortlisted properties, with owner details left out                 |
| Team                     | The admin invites agents by email, and every agent gets every feature                           |
| Bulk Excel import        | Upload a spreadsheet to add many properties and customers at once, with a downloadable template |
| Dashboard and data       | A live overview, and a full export of the agency's data                                         |
| Security and data safety | Each agency sees only its own data, with sign-in through Google                                 |

## Core features

### Property inventory

- Add sale and rental listings for flats, villas, independent houses, offices, shops, plots and warehouses.
- Record title, city, locality, society, address, BHK, carpet or land area, furnishing, description and price.
- Prices are in whole rupees and shown the Indian way, in lakh and crore.
- Keep owner name, owner phone and internal notes on each listing. These stay private to the agency.
- Mark each listing Available, Reserved or Closed. Reserved and closed listings drop out of matching.
- Upload property photos (JPG, PNG or WebP, up to 8 MB each).
- Search and filter the inventory, on desktop or through a filter sheet on mobile.
- Archive a listing and restore it later, so nothing is lost.

### Customer requirements

- Save each buyer or tenant with name, phone, email, lead source and a status: New enquiry, Contacted, Interested, Closed or Lost.
- Capture what they want: buy or rent, property type, city, preferred localities, BHK options, minimum and maximum budget, minimum area, furnishing and timeline.
- Record where the lead came from: referral, WhatsApp, website, property portal, walk-in, social media or other.
- Keep private internal notes on each customer.
- Edit a customer and their requirement together, then jump straight to their matches with **Save & Find Matches**.
- Archive and restore customers.

### Property matching

- Every customer is matched against the live inventory automatically.
- Matches are ranked from Exact match to Strong, Partial and Low, with a score.
- Each match explains itself, criterion by criterion: locality, budget, BHK, area and furnishing.
- The rules are fixed and deterministic. The same inputs always give the same result, so an agent can explain a ranking to a client.
- Hard filters keep bad results out. A listing must be available, the right type, in the right city, for the right deal, and within budget.
- The dashboard and the customer pages use the same matching, so the numbers always agree.

### WhatsApp sharing

- Shortlist the properties you want to send and open a prepared WhatsApp message.
- Edit the text, copy it, or open WhatsApp with it filled in.
- The message contains only customer-safe details: title, locality and city, BHK, area and price. Owner contacts, exact addresses, internal notes and match scores are never included.

### Team and agencies

- Anyone who signs in without an agency can create one and becomes its admin.
- The admin invites several agents by email from **Settings → Team**. The invitation email comes from Supabase, and the invited person joins the agency as an agent.
- The admin can cancel an invitation or remove an agent.
- Every agent can use every feature. Only the admin manages the team, imports data and exports data.
- The workspace shows the agency's own name.

## New in this release

- **Team invitations.** One admin per agency can invite many agents by email, cancel invitations and remove agents. An invited person who already has an account joins the next time they sign in with that email.
- **A simpler agency flow.** A new user creates an agency in one step, or joins one through an invitation. The old owner role is now the admin.
- **Full access for every agent.** There are no feature tiers or locked features inside an agency.
- **Bulk Excel import (admin only).** Upload an `.xlsx` file to add up to 500 properties and 500 customers at a time. A sample workbook with a guide sheet is available to download. Every row is checked first. If any row has a problem, nothing is imported, and the page lists each problem by sheet, row and column. Customers are matched by mobile number and properties by title, location, type and BHK. Rows that already exist are skipped and reported, so uploading the same file twice is safe.
- **Agency name in the workspace.** The sidebar header shows the agency's own name instead of the product name.
- **Billing removed.** The earlier subscription and billing system is gone from the product.

## Sales points

- Built for how Indian agents work: prices in lakh and crore, whole rupees, Indian mobile numbers and WhatsApp as the main channel.
- An agent opens a customer and sees the best properties, with the reason for each. That removes manual searching through a notebook or chat history.
- One price for the whole team can work, since every agent gets every feature.
- It works on a phone as well as a desktop.
- Agencies can bring in existing spreadsheets with the Excel import.
- Owner phone numbers and internal notes never reach customers.

## What is not included yet

Do not advertise these. They are planned for later phases and are not built.

- Sending WhatsApp messages automatically. Today the agent reviews and sends each message. There is no WhatsApp Business integration.
- AI features of any kind.
- A native mobile app or an installable web app.
- Built-in billing or payments. This is why pricing is not decided in the product.

## Notes for the pricing decision

The product has no plan limits, so pricing is open. These are product facts that affect the choice:

- Access is per agency and not per feature. Every agent gets everything, so the natural unit to price is the **number of agents** or the **number of listings**. Either would need a limit added to the product, because none exists today.
- Team management, import and export belong to the admin role only, so these are not per-agent features.
- There is no free trial or usage limit in the product.
- Billing would have to be built as a new phase before any paid plan can be charged. The system that was removed is not coming back as it was.
