# GiftHeaven web app

## Hosted release status (Phase 6.2)

As of 1 October 2026, classification is **NOT READY FOR PRODUCTION**. PR #8 remains open. Production has not been deployed in this release workflow. See [STAGING_ACCEPTANCE.md](STAGING_ACCEPTANCE.md) for Phase 6.1 evidence and [HOSTED_STAGING_SIGNOFF.md](HOSTED_STAGING_SIGNOFF.md) for current hosted gates.

- Staging branch URL: https://gifthaven-staging-git-feature-production-readiness-giftheaven.vercel.app/
- Candidate deployment: https://gifthaven-staging-k3vhxg0l5-giftheaven.vercel.app/
- Staging Supabase: `kuyhrfmccocfikogxvvi`. Use only synthetic data here.
- Existing production-designated Supabase: `skcoyeudhwcxjmufheje`. Its current schema/configuration has not been approved for this release; do not apply staging setup to it by default.
- Production frontend URL: not verified/deployed by this workflow.

The latest code candidate `e2ebd18c24c950559b39e22b65cd69b2313bf495` has successful Frontend checks/check, Vercel, and Vercel Preview Comments checks. Documentation commits require their own fresh CI confirmation. Hosted browser acceptance and the post-merge develop deployment remain required.

Staging has ten tracked migrations and four deployed functions. Email requires provider configuration and must not be advertised as automatic delivery. Payments and receipts are not implemented.

Supabase reports the GiftHeaven organization is on the Free plan. [Leaked-password protection requires Pro or above](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). The warning remains active; no plan upgrade or release-risk acceptance has been performed. Use unique password-manager-generated admin passwords as mitigation, but do not describe this as equivalent to compromised-password screening.

### Environment separation and release order

Set `VITE_SUPABASE_URL`, the matching browser-safe `VITE_SUPABASE_ANON_KEY`, and `VITE_SITE_URL` separately for staging and production. Verify the actual deployed bundle targets the intended project. `VITE_SITE_URL` must be the canonical HTTPS origin used by copied tracking/quotation links. Never expose server credentials through Vite. Edge Functions accept the exact HTTPS origin in `PUBLIC_SITE_ORIGIN` and, when needed for protected staging previews, additional exact HTTPS origins in the comma-separated `PUBLIC_SITE_ORIGINS` secret. Update that allowlist when Vercel creates a new immutable preview URL; it does not authorize requests by itself.

Supabase Auth Site URL and redirect allowlist must match each environment's frontend origin. Keep local development redirects explicit and avoid broad production wildcards. Set Edge Function `PUBLIC_SITE_ORIGIN` for browser CORS and `PUBLIC_SITE_URL` for email links independently. Email secrets (`RESEND_API_KEY`, `CUSTOMER_UPDATE_EMAIL_FROM`) remain server-only. The platform supplies each project's own service-role credential to its functions.

After hosted gates pass: merge PR #8 into develop; deploy and smoke-test that exact develop commit on staging; then review production migrations with a dry run and a verified backup. Deploy all four functions against the intended project explicitly. Promote only the repository's approved, merged release commit. Never copy staging Auth users, enquiries, or tokens into production. Create/verify a production Auth user and matching admin profile using a trusted administrator connection; do not hardcode credentials.

### Rollback

- Frontend: record the accepted deployment ID and commit before release; redeploy the previous known-good Vercel deployment with its matching environment configuration.
- Edge Functions: redeploy the previous reviewed function source against the correct project. Check schema compatibility first.
- Database: applied migrations have no automatic down migration. Prefer an additive forward fix; never reset production. A restore needs a verified Supabase backup/export and a rehearsed recovery process, including any data written after the backup. Storage objects need their own recovery plan.

No automatic rollback, backup schedule, or monitoring provider is claimed as configured.

## Production readiness (Phase 6)

The production deployment steps are in [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md). This repository provides code and configuration; it does not prove that the hosted Supabase project or Vercel site has been deployed or accepted.

`/admin/settings` stores one public, customer-safe `business_settings` row. The migration is `supabase/migrations/20260929000000_business_settings.sql`. Everyone may read published contact/branding settings, but only a verified `profiles.role = 'admin'` user may update the row. The database stamps the editor and update time. Settings cover business/contact details, social links, default currency, quotation terms, payment instructions and deposit defaults. Public contact/footer actions consume the shared settings provider. Verify all values with the business owner before publishing. Quote defaults and transactional payment instructions still require explicit integration with the quotation/payment workflows; entering them in settings alone does not alter existing quotes.

The Vercel project root is `frontend/`. Its `vercel.json` rewrites direct SPA requests to `index.html` so `/admin`, `/track/:token`, and `/quote/:token` can be refreshed. Configure frontend-safe `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_SITE_URL` in Vercel. `VITE_SITE_URL` is the HTTPS public origin; local development falls back to the current browser origin. Existing `VITE_PUBLIC_SITE_URL` remains accepted for older deployments. Keep service-role, email provider and payment secrets in Supabase Edge Function secrets only. Missing Supabase frontend configuration disables backend operations; set these variables before production deployment.

The tracked CI workflow runs type checks, database/function unit tests and a production build on PRs to `develop` and `main` without production secrets. A global error boundary provides a safe fallback for render failures. Monitoring is not connected; choose a provider and alert destination in production. Server-side rate limiting for public token endpoints and enquiry submissions also remains an operational requirement. Edge Functions allow local development origins and the configured `PUBLIC_SITE_ORIGIN`; verify this setting at deployment. No payment or receipt implementation exists in this branch. Read the checklist for backup, storage, Auth URL, Edge Function, staging and live verification steps.

An event styling, décor and gifting portfolio with a quotation enquiry flow for GiftHeaven.zm in Lusaka. The stack is React, Vite, TypeScript, React Router and the Supabase JavaScript SDK.

This workspace is the project root. The application lives in `frontend/`, and versioned database setup lives under `supabase/`.

## Run

With Node.js 24 LTS and npm installed:

```sh
cd frontend
npm install
npm run dev
```

Open **http://127.0.0.1:5173**.

On this machine, where Node/npm are not installed globally, project-local tooling can use the Node runtime bundled with the installed Visual Studio Code app. From the project root:

```sh
export PATH="$PWD/.tools/bin:$PATH"
cd frontend
npm run dev
```

The ignored `.tools/` directory is local development tooling, not application source or a backend. Other developers should install standard Node.js and npm, then use the first commands above.

## Validate and build

From `frontend/`:

```sh
npm run typecheck
npm run build
npm run preview
```

Production output is written to `frontend/dist/`. When deploying, configure the static host to serve `index.html` for client-side routes such as `/services` and `/plan-your-event`.

## Supabase configuration

Copy `frontend/.env.example` to `frontend/.env` when a project is available:

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_WHATSAPP_NUMBER=
```

Only use the project URL and a browser-safe anon/publishable key. Never put a service-role or secret key in frontend variables. Restart Vite after changing `.env`.

`src/lib/supabase.ts` defines a lazy singleton client and an `isSupabaseConfigured` flag. Missing credentials do not prevent the public interface from rendering. The event form can be explored without them, but it clearly disables submission until a Supabase project is connected.

All database and storage calls for enquiries live in `src/services/`. Supabase setup follows its [JavaScript initialization documentation](https://supabase.com/docs/reference/javascript/initializing).

### Phase 2 Supabase setup

The migration at `supabase/migrations/20260923000000_initial_enquiries.sql` creates the seven requested tables, initial service choices, two storage buckets, RLS policies and narrowly scoped enquiry functions. `supabase/config.toml` provides the CLI's local project identity. It was applied to GiftHeaven's Supabase project, ref `skcoyeudhwcxjmufheje`, in the London region. The project dashboard is at [Supabase](https://supabase.com/dashboard/project/skcoyeudhwcxjmufheje). The dashboard currently labels its `main` branch **PRODUCTION**; do not treat it as a disposable test environment.

Install the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), then from this repository's root:

```sh
supabase login
supabase link --project-ref skcoyeudhwcxjmufheje
supabase db push --dry-run
supabase db push
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `frontend/.env` using the project's **public** URL and publishable key from the dashboard's Connect panel, then restart Vite. Never put a service-role key in the frontend. The initial migration is already on this development project; future `db push` runs apply only new migrations. Apply schema changes through migrations; do not paste them directly into a remote SQL editor, because that bypasses migration history. See the [Supabase migration workflow](https://supabase.com/docs/guides/deployment/database-migrations).

The `event-inspiration` bucket is private and limits each image to 5 MB of JPG, PNG or WebP. Uploads require a random request ID and private upload token and are accepted for 24 hours after an enquiry is created. The `gallery` bucket is public for portfolio images; only an admin may manage it. The public can read active services, approved reviews and gallery records, but cannot read enquiries or private inspiration images. The visitor form submits details first, then uploads any selected images. If an image fails, the customer is told that the enquiry details were still received.

Phase 2 introduced enquiries; the current application also includes the Phase 3 admin workspace described below. Admin roles can later be assigned to known Supabase Auth users by a trusted project administrator. Before accepting public enquiries in production, add an abuse-control measure such as CAPTCHA or rate limiting and test the policies against a real project. Do not add the `private` schema to Supabase's exposed API schemas; the public RPC wrappers call its limited internal functions.

The SQL migration installs the 12 starting services, and `supabase/seed.sql` repeats those rows idempotently for local resets. It contains no customer data. A local `supabase db reset` reapplies the migration and then the seed; never run `db reset --linked` against a project containing real enquiries.

### Test an enquiry after connecting Supabase

1. Link the development project, confirm the initial migration is present, and set the public URL and publishable key in `frontend/.env`.
2. Start the frontend and confirm active services load on Home, Services and Step 3 of Plan Your Event.
3. Submit a test event with at least one service and one small JPG, PNG or WebP image. The confirmation should show the server-generated reference and tracking link after the tracking migration is applied.
4. In Supabase Studio, verify one row in `enquiries`, corresponding rows in `enquiry_services` and `inspiration_images`, and a private object in the `event-inspiration` bucket.
5. Using the public anon key, verify active services and approved reviews are readable, while a direct `SELECT` on `enquiries` and `inspiration_images` is denied. Verify a sixth inspiration image and an upload without the returned token are rejected.

The customer never sees raw Supabase errors. The request row and service links are inserted together by a database function. Images upload after that transaction, so a failed image does not erase the enquiry; the confirmation explicitly says how many images failed. On the development project, a disposable request with two services and one PNG was stored and verified, then removed. A separate browser submission reached the confirmation screen and its disposable request was also removed. Anonymous reads of enquiry and inspiration metadata returned HTTP 401; all seven tables were verified to have RLS enabled.

## Main folders

| Folder | Purpose |
| --- | --- |
| `frontend/public/` | Static public files, including supplied portfolio imagery. |
| `frontend/src/assets/` | Reserved for imported images and icons. |
| `frontend/src/components/` | Shared visual elements such as navigation, footer and cards. |
| `frontend/src/pages/` | Public and protected admin route-level screens. |
| `frontend/src/forms/EventForm/` | Multi-step quotation form, validation and review. |
| `frontend/src/config/` | Event, style and temporary budget choices. |
| `frontend/src/lib/` | Central Supabase client configuration. |
| `frontend/src/services/` | Supabase queries and inspiration uploads, kept out of UI components. |
| `frontend/src/context/`, `hooks/`, `types/` | Shared application state, service loading hook and TypeScript models. |
| `frontend/src/styles/` | Global responsive theme. |
| `supabase/migrations/` | Versioned schema, storage and RLS migration. |
| `supabase/functions/` | Customer quotation, tracking, and admin notification endpoints. |
| `supabase/seed.sql` | Idempotent public service reference data. |
| `supabase/config.toml` | Local Supabase CLI identity, without credentials. |

Empty reserved folders contain `.gitkeep` files. They do not contain stub authentication or pretend backend operations.

## Current scope

The Home page includes services, portfolio previews, process, approved reviews when available, Instagram, and calls to action. Home and Services read active services from Supabase when configured; otherwise they show clearly labelled previews. The Gallery page shows administrator uploads alongside the supplied photographs. Plan Your Event contains an eight-step quotation enquiry form that submits to Supabase when the project is configured.

The goal is a quotation enquiry experience, not instant booking or automatic pricing. Phase 2 added the customer form, Phase 3 added the admin workspace, and Phase 4 adds admin-priced quotations and event confirmation.

## Real content still needed

- Owner-approved category names and captions for the seven supplied portfolio photos now shown across the site.
- Verified customer testimonials and permission to publish them. No reviews have been invented.
- Verified business WhatsApp number and enquiry email. The WhatsApp environment variable remains empty, so the success screen links to Instagram for now.
- Owner-approved service descriptions, event budget ranges and About copy.
- Final logo/brand assets if available.

## Team Development

Use one private GitHub repository named `gifthaven-webapp` for the entire project. The frontend and future Supabase migrations belong in this same repository. This project does not need a root `package.json`.

### Clone the repository

```sh
git clone <repository-url> gifthaven-webapp
cd gifthaven-webapp
```

Use the actual repository URL supplied by the owner. Do not put a GitHub token inside the clone URL.

### Install frontend dependencies

Install Node.js 24 LTS and npm, then:

```sh
cd frontend
npm install
```

The committed `package-lock.json` records dependency versions. Use `npm ci` for a clean install from that lockfile, particularly in automated builds.

### Environment setup

From `frontend/`, copy the empty example:

```sh
cp .env.example .env
```

Fill in the required local values:

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_WHATSAPP_NUMBER=
```

The Supabase URL and anon/publishable key are for the approved development project. `VITE_WHATSAPP_NUMBER` enables the public WhatsApp links when the verified business number is added. Never insert service-role credentials or private keys. All `VITE_` variables are browser-visible when used by the application.

`.env` is ignored by Git; `.env.example` is committed with empty values. Share sensitive credentials through an approved private channel, never commits, issues or pull requests. The portfolio preview runs without Supabase credentials; form submission does not.

### Start frontend

```sh
npm run dev
```

Open `http://127.0.0.1:5173`. Before requesting review, run:

```sh
npm run typecheck
npm run build
```

The initial migration was pushed to the linked development project with the Supabase CLI. Team members should run `supabase link --project-ref skcoyeudhwcxjmufheje` locally and coordinate so only one person pushes new migrations at a time.

### Branching strategy

| Branch | Purpose |
| --- | --- |
| `main` | Stable, tested, production-ready code. Do not normally develop directly here. |
| `develop` | Integration branch. Completed features merge here first. |
| `feature/*` | One focused piece of work per branch. |

Before starting a new feature, from the repository root:

```sh
git checkout develop
git pull origin develop
git checkout -b feature/feature-name
```

For example:

```sh
git checkout -b feature/event-form
```

After making changes, inspect the diff and confirm no secrets or generated files are included:

```sh
git status
git diff
git add .
git diff --cached
git commit -m "feat: add multi-step event enquiry form"
git push -u origin feature/event-form
```

Create a pull request from `feature/event-form` to `develop`. Once `develop` is stable and tested, open a separate pull request from `develop` to `main`. Use the repository's PR template and address review conversations before merging. Do not force-push or rewrite shared history.

### Commit convention

Use small, focused Conventional Commits:

| Prefix | Example |
| --- | --- |
| `feat:` | `feat: add event enquiry form` |
| `fix:` | `fix: prevent duplicate enquiry submission` |
| `refactor:` | `refactor: separate Supabase queries from UI components` |
| `style:` | `style: improve mobile navigation` |
| `docs:` | `docs: add team setup instructions` |
| `test:` | `test: cover event form validation` |
| `chore:` | `chore: configure GitHub repository` |

Avoid large commits containing unrelated changes.

### Collaborators and branch protection

The owner should invite teammates through **Repository → Settings → Collaborators → Add people** using their actual GitHub accounts.

Configure branch protection or repository rules where the GitHub plan and permissions support them:

- `main`: require pull requests, at least one approval, and conversation resolution; disallow force pushes and branch deletion.
- `develop`: require pull requests and disallow force pushes.

These are recommended settings, not a claim that remote protections have already been configured. If the private repository's plan does not support a rule, keep the documented PR workflow and do not block local development.

### Suggested responsibilities

These are optional examples, not fixed assignments or permission rules:

- Developer 1: homepage and shared UI components (`feature/homepage`).
- Developer 2: Plan Your Event form (`feature/event-form`).
- Developer 3: Supabase database and storage (`feature/supabase`).
- Developer 4: admin dashboard (`feature/admin-dashboard`).
- Developer 5: gallery, services and responsive testing (`feature/gallery`, `feature/responsive-design`).

Coordinate shared files before starting overlapping features. Phase 2 covers the enquiry form and Supabase foundation; Phase 3 adds the admin dashboard on `feature/admin-dashboard`.

### Supabase team safety

- Never commit a Supabase service-role key, database password, private API key, personal access token or GitHub token.
- Never put service-role credentials in Vite environment variables. Frontend code may use only approved public/publishable Supabase credentials.
- Keep Row Level Security enabled when the database is introduced. Never disable it to bypass a failing policy.
- Commit every schema and policy change as a migration in `supabase/migrations/`.
- Do not manually change production structure without creating the matching migration. Migrations make database changes reproducible for the whole team.
- Review any future privileged operations separately and keep their secrets server-side in Supabase Edge Functions or the appropriate secret store.

### First remote setup

If GitHub CLI is unavailable, create an **empty private** repository named `gifthaven-webapp` on GitHub. Do not initialize it with another README, license or `.gitignore`. Replace `YOUR_GITHUB_USERNAME` below with the owning user or organization:

```sh
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/gifthaven-webapp.git
git push -u origin main
git checkout develop
git push -u origin develop
```

The local `develop` branch must exist before the last two commands. If it has not been created, run `git checkout -b develop` after the first push instead. If `origin` already exists when you run these instructions, inspect `git remote -v` and use the existing correct remote instead of adding or replacing it. Never force-push to resolve a mismatch.

If the owner has GitHub CLI installed, the equivalent authenticated setup is:

```sh
gh auth login --hostname github.com --git-protocol https --web
git checkout main
gh repo create gifthaven-webapp --private --source=. --remote=origin
git push -u origin main
git checkout develop
git push -u origin develop
```

Run repository creation only once, after checking `git remote -v` and confirming the repository does not already exist. For future clones, use the actual private repository URL and make sure the owner has invited each teammate.

## Admin Dashboard (Phase 3)

The private admin workspace is at `/admin/login`. Supabase Auth manages sessions. A signed-in account is authorized only if its matching `public.profiles` row has `role = 'admin'`. Frontend route guards improve navigation, while existing database RLS and Storage policies enforce access to customer data. No service-role key belongs in the browser or in `frontend/.env`.

To create the first admin, use the **Supabase Auth dashboard** to create a user and set their password there. Copy that user's UUID. Then, in the project's SQL editor using a trusted administrator connection, replace the placeholders in this example:

```sql
insert into public.profiles (id, full_name, role)
values ('<AUTH_USER_UUID>', 'GiftHeaven Admin', 'admin')
on conflict (id) do update
set full_name = excluded.full_name, role = 'admin';
```

Do not run this SQL for an unverified account. Do not store the password or an admin token in the repository. An authenticated user with no admin profile cannot manage data. Ordinary authenticated users cannot insert or update their own profile role through the Data API. Admin role assignment remains a trusted dashboard/SQL operation.

| Route | Purpose |
| --- | --- |
| `/admin` | Live enquiry counts and recent requests. |
| `/admin/enquiries` | Search, filter and sort requests. |
| `/admin/enquiries/:id` | Customer/event details, selected services, private inspiration images and status. |
| `/admin/services` | Create, edit, order, activate and deactivate services. |
| `/admin/gallery` | Upload portfolio images, edit metadata and delete images. |
| `/admin/reviews` | Add verified reviews, then approve, hide or delete them. |

The `event-inspiration` bucket remains private. The enquiry detail page creates signed URLs valid for one hour when opened; it does not save signed URLs to the database. The public gallery page displays records from `gallery_images` in addition to the supplied photographs. The public home page requests only approved reviews. The `gallery` bucket remains publicly readable; only administrators may change its objects or metadata.

No Phase 3 schema migration is needed: the Phase 2 migration already includes profile-gated admin RLS, private inspiration access for admins, and admin-only gallery/review/service writes. Keep those policies enabled. If a later schema change is needed, add a new file under `supabase/migrations/` and apply it through the CLI.

For a live admin acceptance test, create a disposable admin user through the Auth dashboard and profile row as above, then sign in at `/admin/login`. Verify the dashboard, enquiry search/detail/status, service activation, gallery upload/delete and review approval. Use a separate Auth user **without** a profiles row to confirm access is denied. Remove test data afterward. The development project may have no admin user yet; do not interpret a successful build as a live authenticated admin test.

## Quotations and Events (Phase 4)

GiftHeaven creates a draft from an enquiry at `/admin/enquiries/:id`, enters line-item prices, a discount, optional tax, a customer note, approved terms and an expiry date, then saves the draft. The `save_quotation_draft` database function writes the header and item list in one transaction. Database triggers calculate line totals, subtotal and total, so browser calculations are only a preview. The admin editor at `/admin/quotations/:id` can preview and download the branded PDF. The quote number is generated by a database sequence (for example `GHQ-2026-000001`). Sending makes a 256-bit random customer token and marks the enquiry `QUOTED`. **Sending does not deliver a message automatically**; the admin copies the secure link or opens a prefilled WhatsApp share.

The customer opens `/quote/:token` without an account. The page calls the deployed `get-public-quotation` Edge Function rather than selecting quotation tables. A first view records `VIEWED` and `viewed_at`. The customer can print or download a PDF, then confirm acceptance or decline. The `respond-to-quotation` Edge Function checks the token, status and expiry in a database transaction; an accepted quote marks the enquiry `CONFIRMED`. Repeating the same answer is safe. No payment or deposit is taken here. Expired or cancelled quotes cannot be accepted. Only customer-safe fields are returned; internal notes, admin profiles and inspiration images are excluded.

Admins can see all quotes at `/admin/quotations`, including status and validity, and review quote history and viewed/accepted timestamps in the editor. The `/admin/events` list reuses confirmed enquiries, sorts upcoming events by date, and filters past, completed and cancelled records. The enquiry detail page remains the event detail view. Its Internal Notes section supports add, edit and delete, and is protected by admin-only RLS. Existing enquiry status controls can mark an event completed or cancelled. The dashboard lists the next five confirmed events.

### Apply and deploy

Run from the repository root after linking the correct Supabase project:

```sh
supabase db push --dry-run
supabase db push
supabase functions deploy get-public-quotation --project-ref skcoyeudhwcxjmufheje
supabase functions deploy respond-to-quotation --project-ref skcoyeudhwcxjmufheje
```

The two Phase 4 migrations are `20260924000000_quotations_events.sql` and `20260924010000_save_quotation_draft.sql`. They create `quotations`, `quotation_items`, `quotation_status_history` and `enquiry_notes`, plus admin RLS and narrowly granted RPCs. Integration migrations `20260928000000_quotation_author_lifecycle.sql` and `20260928010000_quotation_token_search_path.sql` preserve records after an admin account is removed and ensure quotation token generation resolves pgcrypto from the trusted extensions schema. Check the linked project's migration history before applying either integration migration. Earlier project setup documented Phase 4 database/function deployment, but that hosted state has not been reverified during this merge. The dashboard labels its `main` branch **PRODUCTION**, so treat this project as live until the owner creates or confirms a separate development environment. Future production projects need the same migrations and functions deployed independently. Keep `private` out of exposed API schemas. The functions use Supabase's server-side `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`; these secrets must stay in the Edge Function environment. If the project requires one allowed browser origin, set the optional server-side `PUBLIC_SITE_ORIGIN` secret to the deployed website origin. The frontend uses only the existing `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and optional `VITE_WHATSAPP_NUMBER`. No new frontend secret is needed.

Before going live, create the first admin as described above, confirm the frontend host rewrites `/quote/:token` to `index.html`, replace any draft terms with owner-approved text, and share a sent quote link from the final website domain. A local-development link points to localhost and will not work for a customer on another device. Never put a service-role key in `frontend/.env` or a `VITE_` variable. The quote token grants access to one quotation, so send it only to the intended customer. Avoid copying token links into public posts or analytics events. Consider expiry dates and abuse controls before public launch.

### Test the workflow

1. With an admin account, open an enquiry and create a quotation. Add two items, save, and compare saved totals against the preview and PDF.
2. Send the quotation, copy the secure link, and open it in a private browser. Check that `VIEWED` and its timestamp appear in admin. Test PDF download and print.
3. Accept the quote. Check that it becomes `ACCEPTED`, the enquiry becomes `CONFIRMED`, and it appears under Upcoming Events. Repeat acceptance to verify it remains confirmed.
4. Use a separate disposable quotation to test decline, another with a past expiry date to test expiry, and another to test cancellation. Confirm invalid tokens reveal no customer details.
5. Check anonymous access to the four new tables and their admin-only operations. Add an internal note and verify the public quotation response never includes it. Test the mobile quotation page and admin editor.

The Git workflow remains `develop` → `feature/*` → pull request back to `develop`; do not merge an untested quotation branch directly into `main`.

## Customer communication and secure tracking

The customer communication phase adds `/track/:token`, customer-visible updates on enquiry detail pages, tracking-link rotation, and session-preserving public/admin navigation. Customers do not need accounts. After a successful enquiry submission they receive a server-generated reference and a **Track Your Request** link, with a copy action. Partial inspiration-image failures still preserve the request and tracking link. The success page warns customers if the tracking migration has not yet been deployed, without asking them to submit again.

### Database and token security

Apply `supabase/migrations/20260927000000_customer_tracking.sql` after the initial migration. It adds:

- `enquiries.reference`, `tracking_token`, and `tracking_token_created_at`. Existing rows are backfilled, and a database trigger generates values for new enquiries.
- A sequence for human-readable references such as `GH-E-2026-000123`. It is independent of authorization and continues safely past six digits.
- 256-bit tracking tokens generated with PostgreSQL `pgcrypto` (`extensions.gen_random_bytes(32)`), encoded as 64 hex characters and protected by a unique constraint. References, IDs and contact details cannot substitute for the token.
- `customer_updates`, with enquiry ownership, message, flexible type, visibility, server-recorded author and creation time. RLS permits only admins to read or mutate this table. Anonymous direct enquiry/update reads remain denied.
- `customer_update_deliveries`, a private email attempt audit with `PENDING`, `ACCEPTED`, `FAILED` and `UNKNOWN` states. Admins may read it; only server credentials may write. It is not returned to customers.
- `regenerate_tracking_token`, an admin-authorized RPC. Rotation replaces the credential and creation time but preserves the reference and updates. Normal status/message updates never rotate links.
- `customer_tracking_snapshot`, a **service-role-only** RPC with an explicit customer-safe projection. Anonymous and authenticated clients cannot call it. The Edge Function is the public boundary.

The private schema must remain outside the exposed API schemas. Neither the frontend nor its Vite environment contains a service-role key. No SELECT policy was added for anonymous access to enquiry rows, customer updates, internal notes, or notification records.

Tracking links are bearer credentials: anyone with the link can read that request's safe details and updates until the link is rotated. Do not put tokens in analytics, application logs, error messages or support screenshots. The page uses `no-referrer` and `noindex, nofollow`; the endpoint uses `Cache-Control: no-store`. Configure the static host to avoid logging full `/track/*` paths, return `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex, nofollow` for these routes, and keep monitoring tools from collecting their URLs. Serve the SPA fallback for `/track/*` as for other React routes.

### Customer page and status meaning

`get-customer-tracking` receives `{ "token": "<secure-token>" }` by POST. It retrieves one matching enquiry and returns reference, event type/date/time/location/guest count, a customer-friendly status, and visible updates ordered newest first. It never queries `enquiry_notes`, returns submitted notes, customer email/phone, upload tokens, admin identities, notification logs, or raw enquiry objects. Invalid and rotated links receive the same generic 404 response. Unexpected failures produce a friendly unavailable response.

The public page shows current status, an evidence-based progress tracker, latest update, update history and configured contact actions. It refreshes every 30 seconds while visible, and on focus. This uses the secure endpoint; it does not subscribe customers to private database tables. A revoked link clears the visible data on the next check. Completed and cancelled requests retain their update history. A current status is not a historical audit trail, so the UI does not claim skipped milestones were completed.

### Admin workflow and notes

Open `/admin/enquiries/:id` → **Customer Updates**. Choose a type, optionally insert a template, edit the final message and save it. Saving publishes the update on the tracking page. WhatsApp and email are separate, explicit notification actions. Templates live in `frontend/src/config/customerUpdateTemplates.ts`; future text update types are supported by the database.

Customer messages are distinct from the enquiry's submitted `notes` field and the admin-only `enquiry_notes` table. The tracking function never returns either kind of private note.

Admins can copy the customer link or select **Regenerate Tracking Link**. The confirmation states that the customer's previous link will stop working. Share the replacement link after rotation. Deleting a customer update removes it from tracking; it cannot recall a notification already shared outside the app.

**Open Website** in the admin header opens `/` in a new tab without signing out. An authenticated user whose verified profile has `role = 'admin'` sees an account menu with **Open Admin Console** on the public site. These links do not modify identity or role. Database authorization remains enforced by RLS.

### WhatsApp and business contacts

WhatsApp sharing opens `wa.me` with the customer's configured WhatsApp number and an editable prefilled message containing the secure tracking URL. Zambian local numbers are normalized to `260`; international numbers are supported. Opening WhatsApp does not automatically send a message, and no `SENT` flag is recorded. No unofficial WhatsApp API is used.

Set only owner-verified business details in the frontend's public environment:

```env
VITE_WHATSAPP_NUMBER=
VITE_CONTACT_EMAIL=
VITE_CONTACT_PHONE=
VITE_PUBLIC_SITE_URL=
```

`VITE_PUBLIC_SITE_URL` should be the deployed HTTPS site origin, without a path. It controls copied/shared links; local development falls back to the current origin. No business number or email has been invented. If none is configured, the existing GiftHeaven Instagram page is the contact fallback. Customer replies use these external contact actions; there is no chat backend.

### Email architecture and required setup

`send-customer-update` accepts only an `updateId` as its input of interest. It verifies the bearer JWT with Supabase Auth `getUser`, checks the matching admin profile, then retrieves the saved visible update and recipient from the database. Browser-supplied recipient, message and link fields are ignored. The function uses `verify_jwt = false` in CLI configuration because authorization is explicitly verified in its handler, including projects with asymmetric signing keys. This does **not** permit anonymous delivery.

No email provider was configured in the baseline. A Resend adapter is implemented, but email is not live until an operator configures a verified sending domain and server-only secrets:

```env
RESEND_API_KEY=
CUSTOMER_UPDATE_EMAIL_FROM=
PUBLIC_SITE_URL=
```

`PUBLIC_SITE_URL` must be the real HTTPS frontend origin. Store these in Supabase Edge Function secrets, never in a `VITE_` variable. The blank template is `supabase/functions/.env.example`. Hosted Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to functions. When configuration is missing, the UI reports that email requires configuration and the saved customer update remains available.

A unique database claim and provider idempotency key prevent concurrent duplicate sends. `ACCEPTED` means accepted by the provider, not delivered to the inbox. `PENDING`/`UNKNOWN` attempts are not automatically retried. A trusted operator must inspect the provider and delivery log before clearing an unsuccessful claim for another attempt; never clear an accepted claim merely to retry. Provider webhooks/delivery confirmation are outside this phase. No real customer emails or WhatsApp messages are sent by the test suite.

Provider references: [Resend email API](https://resend.com/docs/api-reference/emails/send-email), [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys), [Supabase JWT verification](https://supabase.com/docs/reference/javascript/auth-getuser).

### Quotation, payment and receipt integration boundary

Tracking now includes the matching published quotation number, safe status, and relative `/quote/:token` link. Draft quotations remain hidden. The Edge Function allowlists the summary and rejects arbitrary link destinations. Date-based expiry matches quotation rules. Payment and receipt features are not implemented: the response retains `payment: null` and `receipts: []`. Do not claim payment support or expose raw provider data.

### Deployment and acceptance checklist

The tracked migrations and all four Edge Functions have been deployed to the separate staging project and tested through live API flows. Hosted browser sign-off remains incomplete. Production deployment is still gated; production credentials and email configuration are not supplied by this repository.

1. Use the Supabase CLI against the intended development/staging project. Run `supabase migration list` and reconcile its history first. If a separate unmerged feature's migration is already on that project, do not use `db reset --linked` or overwrite its history to force this branch through.
2. Review `supabase db push --dry-run`, then apply the tracking migration with `supabase db push` after that history is reconciled. Existing enquiries are backfilled in the migration transaction; no customer data is deleted.
3. Deploy all four functions to the explicitly selected project:

   ```sh
   supabase functions deploy get-customer-tracking --project-ref <approved-project-ref>
   supabase functions deploy send-customer-update --project-ref <approved-project-ref>
   supabase functions deploy get-public-quotation --project-ref <approved-project-ref>
   supabase functions deploy respond-to-quotation --project-ref <approved-project-ref>
   ```

4. Configure the verified business contact and HTTPS site origin on the frontend. Configure email secrets only if email delivery is required. Deploy the frontend after the database/functions.
5. Run real staging acceptance with disposable enquiries and an authorized admin: submit, save tracking link, add an update, check anonymous tracking, rotate and verify revocation, verify direct anonymous reads fail, and verify admin/public navigation/logout. Confirm internal notes never appear in the response.
6. Verify WhatsApp's prefilled message manually without sending to an unintended recipient. Email acceptance/delivery requires the configured provider and an approved test recipient. Payment and receipt acceptance must wait until those modules are implemented.

### Automated tests

From `frontend/`:

```sh
npm test
npm run typecheck
npm run build
npx playwright install chromium
npm run test:browser
```

`npm test` runs handler tests and real PostgreSQL migration/RLS tests using **PGlite**, a development-only embedded PostgreSQL runtime. It is test infrastructure, not an application backend. The harness supplies minimal Supabase-owned `auth`/`storage` schemas, then executes both application migrations unchanged. It covers backfill, automatic creation, admin CRUD, anonymous/non-admin denial, token isolation, safe projection, hidden messages, rotation and internal-note exclusion. Handler tests cover invalid tokens, safe errors, bounded requests, statuses, admin verification, trusted recipients, unconfigured email and duplicate/uncertain notification attempts.

Browser tests use intercepted synthetic Supabase responses on a separate Vite port (`5184`). They exercise the actual React interface, but are not live Supabase or provider acceptance tests. They check 360/390/768/1280px layouts, tracking states/refresh/revocation, customer updates and templates, copy/share/rotation, admin/public navigation, logout, public/admin route smoke tests and enquiry submission. Screenshots are written to ignored `frontend/test-results/`.

To use an installed Chrome instead of downloading Chromium, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to that Chrome executable when running `npm run test:browser`. Edge Function type checks can be repeated from the root with:

```sh
deno check supabase/functions/get-customer-tracking/index.ts supabase/functions/send-customer-update/index.ts
```

## Phase 7: Event operations and CRM

Phase 7 is implemented on `feature/event-operations-crm`. Apply the additive migration
`20261003180950_event_operations_crm.sql` to a test environment before deploying this
frontend. This change does **not** deploy or migrate a hosted environment automatically.
Back up the database and review the backfilled customer links before production rollout.

### Admin routes and workflows

- `/admin/customers`: search names, phone, WhatsApp and email, with recent activity,
  enquiry counts, confirmed/completed event counts and a repeat-customer indicator.
- `/admin/customers/:id`: original enquiry history, quotation milestones, recorded event
  completions, contact actions and private editable CRM notes.
- `/admin/events`: upcoming, in-progress, completed and cancelled event lists. Past
  uncompleted confirmed events remain visible under In Progress.
- `/admin/events/:id`: reuses enquiry details, quotation, private inspiration images,
  enquiry notes and customer updates. Adds preparation tasks, requirements, suppliers
  and an internal readiness summary. `/admin/enquiries/:id` offers the same preparation
  tools once the enquiry is confirmed, completed or cancelled.
- `/admin/tasks`: paginated tasks across events with assignee, My Tasks, status, priority,
  due-on-or-before and overdue filters. Open the event to edit its checklist.
- `/admin/suppliers`: create/edit supplier contacts and flexible categories; deactivate
  suppliers instead of deleting their history.

The dashboard shows tasks due within seven days, an overdue-task count/link, and upcoming
confirmed events with operational status and checklist progress. The list remains the
primary planning interface; no separate calendar or staff scheduling system was added.

### Customer linking and history

`customers` stores CRM contacts; enquiries retain every original submitted contact field.
A database trigger links new enquiries and an ordered migration backfills existing ones.
Matching uses case-insensitive trimmed email and normalized phone digits (Zambian local
`0xxxxxxxxx` converts to `260xxxxxxxxx`). Names are never a match key. Only one candidate
with compatible contact fields is reused. Conflicting or ambiguous matches create a
separate customer. Existing CRM contacts are not overwritten by a public submission.
Phone/email possession is not verified; linking is organizational metadata, never an
access credential. There is no automatic customer-merge tool.

The backfill preserves enquiry timestamps. Historical completed events without a known
completion timestamp are listed as completed without inventing a dated timeline entry.
New completion transitions record `completed_at`. CRM notes live in `customer_notes`;
event notes continue using `enquiry_notes`; customer-visible messages remain in
`customer_updates`. History derives from existing enquiry/quotation milestones rather
than copying sensitive audit logs.

### Preparation and assignments

Operational events remain enquiries. `operational_status` is internal:
`NOT_STARTED`, `PLANNING`, `IN_PROGRESS`, `READY`, `COMPLETED`.
It does not replace the customer-facing enquiry status.

Tasks support `TODO`, `IN_PROGRESS`, `BLOCKED`, `DONE`; explicit priorities
`LOW`, `NORMAL`, `HIGH`, `URGENT`; optional assignments to existing admin profiles;
optional deadlines; descriptions and CRUD. Overdue means unfinished with a deadline
before today's date in Africa/Lusaka. Completing a task records a stable timestamp;
reopening clears it. Removal of a profile preserves tasks/notes and clears references.
No new user system or staff permissions were introduced.

Reusable checklist templates contain up to 50 titles. Templates can be created/edited
inside an event, then applied transactionally to any confirmed event. Reapplying skips
existing case-insensitive trimmed titles. Renamed or removed tasks may be added again.
Task deadlines and assignments are set per event, not inherited from templates.

Requirements track category, description, positive quantity, internal notes and
`NEEDED`, `ORDERED`, `AVAILABLE`, `READY`, `USED`. Event suppliers track purpose,
quoted/actual internal costs, notes and `PLANNED`, `CONTACTED`, `CONFIRMED`, `COMPLETED`,
`CANCELLED`. Costs use the business's existing currency convention; these are internal
estimates, not payments, receipts or customer quotation items.

Readiness is manually selected. The readiness card shows task counts and supplier /
requirement counts, not an invented readiness percentage. Completing an event asks for
confirmation and warns about incomplete tasks. It synchronizes operational completion
without silently completing outstanding tasks. Reopening a completed event returns
operations to Planning. Cancellation retains preparation history.

### Security and deployment verification

All seven new tables (`customers`, `customer_notes`, `event_tasks`, `suppliers`,
`event_suppliers`, `event_requirements`, `checklist_templates`) enable RLS. Anonymous
privileges are revoked. Authenticated CRUD policies require `private.is_admin()`, which
checks `profiles.role = 'admin'`. Summary views use `security_invoker=true` so they obey
the same policies. Checklist application explicitly checks the admin role and executes
under the caller's RLS scope. The private CRM insert trigger is not callable by clients.

Customer tracking and quotation projections remain explicit allowlists. CRM notes,
customer links, assignments, operational statuses, requirements and supplier costs
are never added to public responses. Existing admin route protection is unchanged.

Run from `frontend`: `npm run typecheck`, `npm test`, `npm run test:browser`,
`npm run build`. Database tests use PostgreSQL/PGlite with the tracked migrations and
synthetic fixtures. Browser tests intercept backend requests, so they verify local UI
behavior and responsiveness, **not** hosted authorization. They require Playwright
Chromium or `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` pointing to a local Chrome executable.
No lint script is configured.

Before releasing, apply the migration to staging, inspect customer matching on staging
fixtures, and rerun authenticated/anonymous/non-admin checks against Supabase itself.
Verify PostgREST exposes the two new invoker views and checklist RPC. Then run the hosted
CRM/task/supplier flows, inspiration access, quotation acceptance and tracking regression.
The CRM portion alone needs no new Edge Function. Do not drop CRM tables as a casual rollback;
retain operational records and restore a tested backup only with a deliberate recovery
plan. Payments/receipts remain outside this phase; email still requires provider setup.

## Google Calendar integration (feature branch)

The optional business-calendar integration uses one primary connection. An admin visits
`/admin/settings/integrations`, connects a Google account, selects a writable calendar,
and enables automatic sync. Quotation acceptance already changes an enquiry to
`CONFIRMED` in PostgreSQL. The new migration queues that booking for synchronization
without making Google availability part of the customer transaction. Later changes to
date, time, venue, location, guest count, or booking status queue an update. The
server function uses a stable Google event ID and updates the existing event on retry.
Cancelled bookings keep their existing Google event with a `CANCELLED` title. Completed
events remain on the calendar. If no start time exists, the event is all day. A start
time without an end uses the configured duration (initially 180 minutes); the business
timezone defaults to `Africa/Lusaka`. Popup reminders default to 7 days, 1 day, and
2 hours before the event. Checklist tasks are not synchronized.

The integration requires these **server-only** Supabase Edge Function secrets:
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`,
`GOOGLE_CALENDAR_CRON_SECRET`, `PUBLIC_SITE_URL`, and `PUBLIC_SITE_ORIGIN`.
The hosted Supabase runtime supplies its URL and service-role key. See
`supabase/functions/.env.example` for placeholders; none belong in Vite variables.
The Google refresh token is encrypted in Supabase Vault. The browser can read only
admin-gated connection metadata and sync status. Access tokens and refresh tokens
never appear in browser responses. Admin mutations recheck the Supabase JWT and
`profiles.role` inside the Edge Function.

To configure staging, create a Google Cloud project, enable the Google Calendar API,
configure an OAuth consent screen and web application credentials, then authorize
`https://<staging-project-ref>.supabase.co/functions/v1/google-calendar-callback`
as an exact redirect URI. Set the six secrets above in the **staging** Supabase project,
with the redirect URI matching Google Cloud exactly and `PUBLIC_SITE_URL` set to the
hosted staging origin. Deploy `google-calendar` and `google-calendar-callback` after
applying `20261004060859_google_calendar_sync.sql`. Repeat with separate credentials,
redirect URI, secrets, and business account for production. For local development,
register the local Supabase callback URI separately and use local function secrets;
Google permits localhost HTTP for development only. Google OAuth consent verification
may be required before broad use. [Google's web-server OAuth guide](https://developers.google.com/identity/protocols/oauth2/web-server)
and [Calendar scope guide](https://developers.google.com/workspace/calendar/api/auth)
describe the current consent and scope requirements.

Automatic sync requires a **server-side recurring call** to `google-calendar` with
JSON `{"action":"cron"}` and the `x-calendar-cron-secret` header. Configure this in
Supabase Cron, storing that header value in Vault, at a suitable interval such as
every five minutes. The function processes a bounded queue of 25 pending or failed
bookings per run; failures also remain visible for manual retry. Without this Cron job, only the admin
`Sync now` and `Sync upcoming events` actions run. Bulk sync processes up to ten
upcoming unsynchronized bookings per click and reports how many remain. Do not put the cron secret in a
browser, cron URL, or Git. The Edge Function has JWT gateway verification disabled
because its cron action uses this separate secret; every admin action validates the
Supabase user and admin role in the handler. The callback consumes a one-time,
10-minute OAuth state and PKCE verifier before storing the refresh token in Vault.

Changing the selected calendar queues existing bookings for migration. The server
marks an old event `MOVED` before creating the booking on the new calendar. If the
connected Google account no longer has access to the old calendar, migration fails
and an admin must resolve that old event in Google before retrying. Disconnect revokes the
Google grant where possible, deletes the Vault secret, stops future synchronization,
and leaves historical Google events intact. Reconnect and reselect the calendar if
access expires. Test connection, time zone, reminders, create/update/cancel, duplicate
prevention, and non-admin denial on staging before treating the integration as live.
No Google credentials are included in source. The staging acceptance results below
describe live tests; they do not imply production deployment.

### Google Calendar staging status (6 October 2026)

The staging project is `kuyhrfmccocfikogxvvi`. Its exact OAuth redirect URI is
`https://kuyhrfmccocfikogxvvi.supabase.co/functions/v1/google-calendar-callback`.
The event-operations and Calendar migrations are applied with the tracked versions
`20261003180950` and `20261004060859`, followed by the scheduler-extension,
server-role grant, and pg_net schema correction migrations dated 5 October 2026.
Both Calendar Edge Functions are deployed.
The pre-credential checks returned 403 for unauthenticated admin actions and 401
for Cron without its secret; the callback returned 503 while Google configuration
was absent. A foreign web origin was not granted CORS. These checks proved endpoint
rejection, not a completed Google sync.

Staging now has a dedicated Google Cloud project, `GiftHeaven Calendar Staging`
(`giftheaven-calendar-staging`), with the Calendar API enabled. Its external OAuth
app remains in Testing with one approved test user. The web client has only the
staging Supabase callback above. `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`
are stored in staging Edge Function secrets; the initial secret was rotated and
disabled. The staging `GOOGLE_REDIRECT_URI`, `PUBLIC_SITE_URL`, and
`PUBLIC_SITE_ORIGIN` secret digests match the callback and hosted preview origin.
The approved test account completed the OAuth callback; one connection and its
Vault refresh-token reference are present in staging. A separate writable
`GiftHeaven Staging` calendar was created with the Lusaka time zone, selected in
GiftHeaven, and automatic sync enabled. The admin UI reported that Test connection
worked. Testing-mode Google refresh tokens
for these Calendar scopes may expire after seven days; reconnection or an
appropriately verified production OAuth app will be needed for sustained use.

The server-only Cron secret is configured in the Edge Function environment and
Supabase Vault. A five-minute
`giftheaven-google-calendar-staging` job calls the function. Its first call
revealed a missing server-role grant in the staging Data API; the tracked
`google_calendar_server_grants` migration fixed that. The next scheduled call
returned HTTP 200 with zero work, confirming transport and shared-secret
authentication. `pg_net` was then moved into the `extensions` schema after
confirming its request queue was empty; another authenticated call returned 200.
Live staging checks used an existing synthetic confirmed dinner, reference
`GH-E-2026-000002`. Bulk sync created one Google event in the separate calendar,
and a second bulk sync reported zero new events. The Google event had the expected
title, date, venue, and 1-week, 1-day, and 2-hour reminders. Changing its time and
venue, moving its date, and cancelling it updated the same Google event ID; the
cancelled title was clearly marked. The fixture and Google event were restored to
their original confirmed, all-day 24 December details. Its mapping is `SYNCED`
with no error. The scheduled worker processed a queued update, a cancellation,
and a synthetic `FAILED` mapping that it retried successfully. The Google Calendar
account UI was displaying UTC during the timed test, so the 18:00 Lusaka booking
appeared there as 16:00 UTC. This was a display conversion, not a stored time shift.

Anonymous Calendar admin calls returned 403; an unsigned Cron call returned 401;
a foreign origin received no CORS allow-origin header. Database role checks denied
anonymous access to Calendar connection data and prevented a synthetic non-admin
from reading or updating connection, sync, or audit rows. The Vault reference
column was not directly selectable even by the simulated admin database role.
These checks do not replace a live authenticated non-admin HTTP test of every
Calendar action. A fresh enquiry progressing through quotation acceptance,
disconnect/reconnect, and an actual Google outage/recovery have not yet been
tested end to end. Keep the integration on staging until those checks pass. The
feature preview builds on Vercel, and the authenticated admin used its integration
page to select the calendar, test the connection, and run bulk sync. Scoped Vercel
team API calls still return 403. Supabase's leaked-password protection is
unavailable on this project's Free plan; use long, unique admin passwords and MFA
until an upgrade makes it available. Do not use this integration in production
until the remaining acceptance checks pass.
