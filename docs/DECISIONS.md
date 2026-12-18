# Decisions

- **App Router modular monolith.** Route groups keep URLs short while layouts separate public and workspace views. Feature folders keep domain logic separate from UI as the modules grow.
- **Manual shadcn setup.** Commit the component configuration, CSS tokens and source for the required button primitive. Radix handles focus and keyboard interactions in the mobile drawer and profile menu.
- **Bundled Geist.** The npm font package keeps builds independent of Google Fonts availability.
- **Read-only fixtures.** A shared in-memory fixture supplies listings, customers and predefined sample match relationships. This keeps Phase 1 independent of credentials and browser persistence. Adding a repository boundary is deferred until the first write workflow.
- **Demo navigation.** Links open real workspace pages. Creation actions arrive with their corresponding modules.

- **Browser repository.** One versioned adapter supplies the property screens, dashboard and scripted matching preview. Operations use Web Locks to serialise writes across cooperating tabs when supported. Without Web Locks, overlapping writes in separate tabs can conflict. Browser storage is origin-specific, unencrypted by the app and intended for fictional data.
- **Pricing and area.** Sale prices use compact Indian labels and rental prices use a monthly label. The form and details show exact INR. Price ranges require a transaction type, and mixed results sort prices within each transaction type. Plots use a separate land area field.
- **Archive lifecycle.** Archived listings stay readable and can be restored. Restore is required before editing so active statistics and availability remain independent of archival status.

- **Atomic demo customer saves.** Profiles and requirements are independent domain records inside one versioned storage document. One write avoids leaving a profile behind if saving its requirement fails.
- **Derived match counts.** The same engine supplies the directory, details, matching page and dashboard. It stores no scores. Full-precision ordering avoids ties caused by display rounding.
- **Fictional recipients and private fields.** Seeded customers always use recipient-free WhatsApp links. A field allowlist governs generated listing messages. Agents can review, edit and copy the text before opening WhatsApp.

- **Pricing before activation.** Public pricing and domain calculations can ship with the browser demo. Billing writes, owner and platform administration, and runtime entitlement enforcement depend on verified tenant persistence.
- **Historical amounts and calendar billing.** Production agreements snapshot their price. Renewals use a UTC calendar anchor and revenue calculations aggregate integer paise before rounding.

## Development and production environments

`APP_ENV` (`dev` or `prod`) selects the data environment independently of the Next build mode. Production requires a hosted Supabase project URL and an HTTPS origin; development uses the local stack. Local SQL commands select the disposable Docker database. Historical migrations remain immutable. Local bootstrap supplies the platform event-trigger function referenced by the historical revocation. Release operators verify migrations before manually deploying the corresponding application build.
