# GiftHeaven

GiftHeaven is a React and Supabase app for an event styling and gifting business in Lusaka. The public site is a portfolio and enquiry flow. Customers request a tailored quotation, follow their request through a private link, and can accept or decline a sent quotation. Admins manage enquiries, customer updates, quotations, confirmed events, CRM records, preparation tasks, suppliers, content, and business settings.

This is a **manual quotation workflow**, not instant booking or online checkout. Payments and receipts are not implemented. WhatsApp actions open a prefilled message for a person to send; automatic WhatsApp delivery is not implemented. Email delivery requires a configured provider.

## Current release state

`develop` includes Google Calendar integration and public/admin UI polish (PRs [#11](https://github.com/ilu02/gifthaven-webapp/pull/11) and [#10](https://github.com/ilu02/gifthaven-webapp/pull/10), merged 8 October 2026). Its merge commit is `7fcafc8bbf0d8e1476f80957a6d17ea129b76686`. TypeScript, 45 automated tests, and the production build passed on that commit. The [protected staging deployment](https://gifthaven-staging-767enhoqf-giftheaven.vercel.app) was opened in Safari on 8 October. Public routes, admin navigation, a fresh synthetic enquiry, tracking, quotation creation and acceptance, and a single-event Google Calendar sync passed. See [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md) for the scope and remaining checks.

**Production has not been deployed or accepted.** A preview build and local tests do not prove production readiness. Staging Supabase is `kuyhrfmccocfikogxvvi`; the separate production-designated project is `skcoyeudhwcxjmufheje`. Use synthetic records only in staging. See [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md) for current deployment gates and manual checks; recheck each result before release.

The read-only production audit on 8 October found only 3 of 15 migrations and 2 of 6 Edge Functions applied. All 11 existing public tables have RLS and the inspiration bucket is private, but the production Security Advisor still flags the old publicly callable `rls_auto_enable()` helper. The production Auth Site URL is still `http://localhost:3000` with no allowed redirects, and the Free plan has no scheduled project backups. Production migrations, functions, Auth settings, and the frontend must not be promoted until the release gates pass.

## Stack and layout

- Frontend: React, Vite, TypeScript, React Router. App code and `package.json` live in `frontend/`.
- Backend: Supabase Auth, PostgreSQL, Row Level Security (RLS), Storage, Edge Functions, and Cron for optional Google Calendar sync. Versioned SQL is in `supabase/migrations/`.
- Hosting: Vercel preview deployment, with `frontend/` as the project root. `frontend/vercel.json` rewrites application routes to `index.html`.
- Branches: `develop` is integration, `main` is the release branch, and focused work uses `feature/*` pull requests. Merging into `develop` does not deploy production.

## Local development

Use Node.js 24 and npm. From the repository root:

```sh
cd frontend
npm ci
cp .env.example .env
# Fill in the browser-safe Supabase values for the intended environment.
npm run dev
```

Open `http://127.0.0.1:5173`. The required frontend variables are `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (a publishable/legacy anon key). Without them, backend operations are unavailable. `VITE_SITE_URL` is the canonical public origin used in shared links; local development can use the current browser origin. Optional fallback contact variables are listed in [`frontend/.env.example`](frontend/.env.example). Business contact and social links are managed through `/admin/settings` once the backend is connected.

Every `VITE_` value is browser-visible. Never place a service-role key, Google client secret, email provider key, or database password in `frontend/.env` or Vercel frontend variables. The `.env` files are ignored by Git; example files contain placeholders.

Run checks from `frontend/`:

```sh
npm run typecheck
npm test
npm run build
npm run preview
```

`npm run test:browser` runs Playwright browser tests and needs an installed browser and test configuration. CI runs `npm ci`, typecheck, tests, and build on pull requests to `develop` and `main`. There is no lint script. The build succeeds but reports a large, lazily loaded React PDF chunk.

## Supabase setup

The repository contains 15 ordered migrations and six Edge Functions. Keep staging and production credentials, Auth users, storage objects, and Google Calendar credentials separate. Link and inspect the **intended** project before changing it:

```sh
supabase login
supabase link --project-ref <project-ref>
supabase migration list
supabase db push --dry-run
```

After reviewing the dry run and backup state, apply pending migrations with `supabase db push`. Do not reset a linked project or recreate schema manually in the Dashboard. Deploy the tracked functions against the same project:

```sh
supabase functions deploy get-customer-tracking --project-ref <project-ref>
supabase functions deploy get-public-quotation --project-ref <project-ref>
supabase functions deploy respond-to-quotation --project-ref <project-ref>
supabase functions deploy send-customer-update --project-ref <project-ref>
supabase functions deploy google-calendar --project-ref <project-ref>
supabase functions deploy google-calendar-callback --project-ref <project-ref>
```

Verify function versions, migrations, RLS policies, and Storage buckets in each environment. The `event-inspiration` bucket is private; the `gallery` bucket is public for approved portfolio images, with admin-only writes. Keep the `private` database schema outside Supabase's exposed Data API schemas. `supabase/seed.sql` contains idempotent public service reference data, not customer records.

### Server-only configuration

Store function secrets in the correct Supabase project. [`supabase/functions/.env.example`](supabase/functions/.env.example) lists placeholders:

| Setting | Purpose |
| --- | --- |
| `PUBLIC_SITE_URL` | HTTPS frontend origin used in generated email/OAuth links. |
| `PUBLIC_SITE_ORIGIN` | Exact allowed browser origin for Edge Function CORS. |
| `PUBLIC_SITE_ORIGINS` | Optional comma-separated exact preview origins; update when immutable preview URLs change. |
| `RESEND_API_KEY`, `CUSTOMER_UPDATE_EMAIL_FROM` | Optional customer-update email delivery, with a verified sender. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Optional Google Calendar OAuth connection. |
| `GOOGLE_CALENDAR_CRON_SECRET` | Server-only authorization for scheduled Calendar reconciliation. |

Hosted Supabase provides each project's function runtime credentials. Do not copy a staging service-role credential into production or send any server credential to the browser. CORS is an origin restriction, not a replacement for token and admin authorization checks.

## Admin access and business settings

Admins sign in at `/admin/login`. Access requires a Supabase Auth user **and** a matching `public.profiles` row with `role = 'admin'`; a signed-in non-admin is denied. Create the first Auth user in the intended project's Supabase Dashboard, then assign the role through a trusted administrator SQL connection using that user's verified UUID:

```sql
insert into public.profiles (id, full_name, role)
values ('<AUTH_USER_UUID>', 'GiftHeaven Admin', 'admin')
on conflict (id) do update
set full_name = excluded.full_name, role = 'admin';
```

Do not commit or share passwords. Password recovery is available at `/admin/forgot-password`; set that environment's Supabase Auth Site URL and allowed redirect URL to the actual site, including `/admin/reset-password`, before relying on emailed recovery links. The public admin account menu and admin **Open Website** link only navigate; they do not change identity or authorization.

At `/admin/settings`, enter owner-approved business name, contact details, social links, quotation terms, currency, and other defaults. The public site reads the customer-safe settings row; only admins may modify it. Leave unknown information blank. Entering payment instructions in settings does not add payment processing. `/admin/settings/integrations` manages the optional Google Calendar connection.

## Customer and event workflows

- A visitor submits the eight-step `/plan-your-event` form. PostgreSQL generates a readable reference and a 256-bit tracking token. The confirmation page offers `/track/:token` and a copy action.
- The token is a bearer credential for **one** request; the reference, email, phone, and enquiry ID do not grant access. `get-customer-tracking` returns only customer-safe fields and visible updates. Admin internal notes, CRM data, supplier costs, and inspiration files stay private. An admin can rotate a link, invalidating the old one.
- Admins create quotation drafts from enquiries, price items, preview a PDF, and explicitly send a quotation. A draft is not public. A sent quote can be opened at `/quote/:token`; the customer may accept or decline under server-enforced status and expiry rules. Acceptance confirms the enquiry. Sending a quote does not automatically notify the customer.
- Customer updates are written in the admin enquiry view and shown on tracking. They are separate from `enquiry_notes` and CRM notes. A WhatsApp share opens a prefilled message with the public tracking or quote link. Opening the link is not proof a message was sent.
- The admin workspace provides customers and history, confirmed-event operations, checklists, tasks, suppliers, requirements, services, gallery, reviews, and settings. Preparation status and supplier information are internal and never appear in customer tracking.

Private data is protected by RLS and function-level checks. Public token functions return allowlisted projections rather than raw rows. Do not publish tracking or quotation links in analytics, logs, screenshots, or public posts. Invalid and rotated links show a generic error.

## Google Calendar (optional)

The staging integration connects one approved Google account and selected writable calendar at `/admin/settings/integrations`. It queues confirmed bookings for synchronization; date, time, venue, guest-count, and status changes update the same Google event on retry. Cancelled events are marked cancelled; completed events remain in the calendar. Checklist tasks are not synchronized. The business timezone defaults to `Africa/Lusaka`, and reminder defaults are 7 days, 1 day, and 2 hours.

To set up another environment, enable the Google Calendar API in a separate Google Cloud project, configure its OAuth consent and web client, and register the exact callback `https://<project-ref>.supabase.co/functions/v1/google-calendar-callback`. Set that project's server-only secrets above, apply all Calendar migrations, and deploy both Calendar functions. Automatic sync also needs a server-side recurring call to `google-calendar` with `{"action":"cron"}` and the `x-calendar-cron-secret` header; keep that secret in Supabase Vault/Cron, not the browser or Git. Without Cron, admins can sync manually.

Staging used a separate **GiftHeaven Staging** calendar and verified connection, initial sync, duplicate prevention, update, cancellation, and retry with synthetic events. Production Calendar configuration and end-to-end acceptance remain outstanding. Do not reuse staging OAuth credentials for production.

## Deployment and remaining work

Vercel must build from `frontend/` with environment-specific `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_SITE_URL`. Set Supabase Auth Site URL and allowed redirects to the deployed origin. Keep `/admin`, `/track/:token`, and `/quote/:token` refreshable through the SPA rewrite. Preview URLs may be protected and change between commits; update exact Edge Function CORS origins when needed.

An optional Netlify staging fallback is prepared in [`netlify.toml`](netlify.toml). The Vercel preview is now reachable, but the connected Vercel account still cannot inspect the GiftHeaven team's project settings. Netlify has **not** been connected or deployed. If selected, connect this repository in Netlify with a staging branch, set only browser-safe staging `VITE_` values, and use its actual HTTPS origin for `VITE_SITE_URL`. Then add that exact origin to staging Edge Function CORS and Supabase Auth redirects before testing login, tracking, quotation, and Calendar OAuth. Keep production Supabase and credentials out of this staging preview.

Before production release, complete the remaining hosted authorization and negative-path checks, verify production migrations/RLS/Storage/function versions and admin access, configure approved business content and Auth redirects, check backups and a restore plan, and add operational monitoring and server-side abuse controls. Supabase leaked-password protection was unavailable on the staging Free plan at the last review; verify the production plan and use strong unique admin credentials and MFA. Email requires a verified sender and provider secrets. Payments and receipts remain out of scope.

For rollback, redeploy a known-good Vercel frontend commit and compatible Edge Function versions. Database migrations have no automatic down path; prefer additive forward fixes and use a verified backup/restore process if recovery is required. No automatic rollback or backup schedule is claimed.
