# GiftHeaven production checklist

This is an operator checklist, not a claim that the hosted project is ready. Use a staging Supabase project and test data before changing the live project.

## Release status, 8 October 2026

**Not ready for production deployment.** Statuses apply only to the stated
environment. An unchecked item below is not a pass. PRs #11 and #10 are merged
into `develop` at `7fcafc8bbf0d8e1476f80957a6d17ea129b76686`;
production has not been deployed.

| Area | Status | Evidence / remaining action |
| --- | --- | --- |
| Merged `develop` TypeScript, 45 automated tests, production build | PASS | Reran on `7fcafc8` after both merges. The lazy PDF chunk still triggers a size warning. |
| Lint | NOT CONFIGURED | No lint script exists. |
| Latest PR checks | PASS | PR #10 checks and Vercel preview passed for `369959f`; Vercel reports a successful Preview deployment for merge commit `7fcafc8`. |
| Staging schema/functions | PASS | Supabase connector confirms all 15 tracked migrations and six ACTIVE functions on `gifthaven-staging` (`kuyhrfmccocfikogxvvi`). |
| Staging RLS/storage configuration | PASS (prior live tests) | Phase 6.1 verified private data and inspiration storage; recheck before production promotion. Calendar OAuth state is intentionally RLS deny-all. |
| Staging API authorization/isolation | PASS (prior live tests) | Synthetic admin/non-admin and token isolation tests passed; see [STAGING_ACCEPTANCE.md](STAGING_ACCEPTANCE.md). Three quotation SECURITY DEFINER functions retain tested admin guards. |
| Fresh post-merge hosted browser smoke | PARTIAL PASS | The protected merge-commit preview opened in Safari on 8 October. Home, Services (12 entries), Gallery (41 images), Plan Your Event, invalid tracking/quotation links, and unauthenticated `/admin` redirect rendered. Signed-in dashboard, enquiries, quotations, events, customers, tasks, suppliers, settings, services, gallery, reviews, and integrations loaded. A fresh synthetic enquiry `GH-E-2026-000015` submitted, its tracking page loaded, quotation `GHQ-2026-000009` was saved/sent/viewed/accepted at K150, and the enquiry became CONFIRMED. Remaining: hosted non-admin route denial, full responsive sweep, and additional negative-path checks. |
| Vercel configuration inspection | BLOCKED | The connected Vercel account lists no accessible teams; project/team environment settings cannot be verified. Restore `giftheaven` team access without disabling preview protection. |
| Alternative staging host | PREPARED, NOT DEPLOYED | Root `netlify.toml` builds `frontend/` and rewrites SPA routes. A Netlify account/repository connection, staging-only `VITE_` values, Auth redirects, and exact Edge Function CORS origin are still needed. |
| Leaked-password protection | BLOCKED | Staging Security Advisor still reports it disabled. The Free-plan limitation and production risk require review and a documented release decision. |
| Email | NOT CONFIGURED | Requires provider/verified sender; keep configuration-required UI and truthful errors. |
| Payments and receipts | NOT APPLICABLE | Not implemented and excluded from release claims. |
| WhatsApp UI/open verification | PARTIAL PASS | The merged admin quotation generated a `wa.me` link with the synthetic recipient and the correct HTTPS public quotation URL. It was inspected, not opened; no delivery was claimed. |
| Calendar on merged preview | PASS (synthetic smoke) | Initially, the merged Vercel origin was missing from staging `PUBLIC_SITE_ORIGINS`, so Calendar settings failed. Added that exact origin while retaining the prior Calendar preview origin. Preflight now allows both and denies an unrelated origin. Safari showed the connected GiftHeaven Staging calendar; Test connection passed. The new confirmed synthetic booking moved from PENDING to SYNCED, with one sync row; a repeat sync retained the same Google event link. |
| Merge and post-merge staging | PARTIAL | PRs #11 and #10 are merged. The merged `develop` preview now passes the public/admin/quotation/Calendar smoke described above. Full hosted authorization and responsive acceptance remains. |
| Production Supabase schema/functions | BLOCKED | Read-only audit: `skcoyeudhwcxjmufheje` is healthy but has only the first 3 of 15 migrations and 2 of 6 functions. The remaining 12 migrations and four functions require a backup, dry run, staged rollout, and verification. No production changes made. |
| Production RLS/storage | PARTIAL | All 11 existing public tables have RLS. Policy metadata gates private enquiries, notes, quotations, and inspiration reads on `private.is_admin()`; public inspiration upload uses `private.can_upload_inspiration()`. `event-inspiration` is private and `gallery` is public. Live anonymous/non-admin checks and all pending-table policies remain unverified. |
| Production Security Advisor | BLOCKED | The old `public.rls_auto_enable()` is still callable by anon and authenticated users; its tracked restriction migration is pending. Three quotation SECURITY DEFINER warnings require the existing tested admin guards. Leaked-password protection is disabled. |
| Production frontend config, Auth, domain, admin | BLOCKED | Vercel team settings are inaccessible. Production Supabase Auth Site URL is still `http://localhost:3000` with no allowed redirects; choose a reachable HTTPS host, configure exact URLs, and test admin recovery/login. Business data and production admin flow remain unverified. |
| Production deployment/smoke/security | BLOCKED | `main` contains an early website preview, but the current app on `develop` has not been promoted. GitHub's Production deployment record was blocked on 29 September; no successful production release of the current app is verified. |
| Monitoring | NOT CONFIGURED | Provider and alert destination still required. |
| Backups, restore rehearsal, abuse controls, real content | BLOCKED | Production Supabase Dashboard explicitly says its Free plan has no project backups. Take and validate a secure manual database export, with a separate Storage-object plan, before touching the 12 pending migrations. Abuse controls and owner-approved content also remain. |

See [HOSTED_STAGING_SIGNOFF.md](HOSTED_STAGING_SIGNOFF.md) for historical hosted checks
and [README.md](README.md#deployment-and-remaining-work) for rollback limitations.

## Before deployment

- [x] Confirm `develop` includes the merged Calendar and UI work (PRs #11 and #10).
- [ ] Replace placeholder business details and verify permission to publish portfolio photos and reviews.
- [x] Run `npm run typecheck`, `npm test`, and `npm run build` on merged `develop`; CI ran `npm ci` on the PR head.

## Supabase and migrations

- [ ] Create or select the production Supabase project; preserve a separate staging project.
- [x] Identify production project `skcoyeudhwcxjmufheje` and separate staging project `kuyhrfmccocfikogxvvi`; both were ACTIVE_HEALTHY on 8 October 2026.
- [x] Compare production migration history with tracked `supabase/migrations/`: 3/15 applied, 12 pending. Staging has 15/15.
- [ ] Review `supabase db push --dry-run` against staging, apply there, test, then apply to production. Never reset the linked production database.
- [x] Inspect production metadata: all 11 currently existing public tables have RLS enabled. This does not verify policies or the 12 pending migrations.
- [ ] Verify RLS and grants on `profiles`, `enquiries`, `enquiry_notes`, `customer_updates`, `quotations`, `business_settings`, and other private tables after migration.
- [ ] Confirm an anonymous and an ordinary authenticated user cannot read or modify private data.
- [ ] Confirm a usable production backup and recovery path, then rehearse the 12 pending migrations against a non-production copy with representative data. The CRM migration backfills customer links; the Calendar extension relocation drops and recreates `pg_net` only after its queue is empty.

## Storage

- [x] Inspect production bucket metadata: `event-inspiration` is private and `gallery` is public by design.
- [ ] Verify the inspiration bucket remains private and public customers cannot read other customers' uploads.
- [ ] Verify gallery policies permit only authorized admins to upload and change photos.
- [ ] Check file-size and MIME restrictions, signed URL expiry, and image ownership/consent.

## Edge Functions

- [x] Inventory production functions: only `get-public-quotation` and `respond-to-quotation` are ACTIVE; the four tracking, email, and Calendar functions are absent.
- [ ] For production, deploy all six tracked functions only after required migrations: `get-customer-tracking`, `send-customer-update`, `get-public-quotation`, `respond-to-quotation`, `google-calendar`, `google-calendar-callback`. All six are already ACTIVE on staging.
- [ ] Set function secrets through Supabase, never Vite. Configure `PUBLIC_SITE_URL` and `PUBLIC_SITE_ORIGIN` for the actual HTTPS site where used.
- [ ] Test malformed, expired, rotated, and cross-customer tokens. Confirm safe errors and no internal notes.
- [ ] Add server-side abuse controls for public token endpoints and public enquiry submission before broad launch. Client-only throttling is insufficient.
- [ ] Verify function CORS against production and local origins; set `PUBLIC_SITE_ORIGIN` for the deployed HTTPS frontend. Unknown origins must not receive a CORS allow-origin header.

## Frontend and environment

- [ ] If Vercel access cannot be restored, connect the repository to a separate Netlify staging project using `netlify.toml`. Verify the branch, build output, browser-safe staging variables, HTTPS URL, direct-route refreshes, and staging Supabase target before using it for acceptance. Do not point it at production Supabase.
- [ ] Deploy `frontend/` to Vercel. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_SITE_URL` (HTTPS origin). Do not set service-role or provider secrets with `VITE_`.
- [ ] Confirm deployment commit authors use an email verified on the linked GitHub account (the GitHub private `users.noreply.github.com` address is suitable); Vercel may block previews it cannot attribute.
- [ ] Verify direct refresh of `/admin`, `/track/:token`, and `/quote/:token` works through `frontend/vercel.json` rewrite.
- [ ] Check mobile and desktop layouts, loading/empty/error states, keyboard focus, and image quality.
- [ ] Enter business settings at `/admin/settings`; verify phone, WhatsApp, email, address, social links, quote terms, deposit, and payment instructions.

## Auth, domain and security

- [x] Inspect production Auth URL configuration: Site URL is `http://localhost:3000` and the redirect allowlist is empty (8 October 2026). No change was made.
- [ ] Apply the tracked `restrict_rls_auto_enable` migration before release; the production Security Advisor currently flags its public execute permission. Re-run the advisor and live anonymous test afterward.
- [ ] Connect a domain only after ownership is confirmed; enable HTTPS.
- [ ] Set Supabase Auth Site URL to production HTTPS origin and allow the local development and production callback URLs.
- [ ] Create the first Auth user through the Supabase dashboard; assign `profiles.role = 'admin'` using a trusted administrator connection.
- [ ] Test admin login/logout, non-admin denial, and admin/public navigation.
- [ ] Scan Git history and deployed environment for accidentally exposed credentials. Rotate any exposed key.

## Testing and post-deployment verification

- [ ] Submit a disposable enquiry; check the admin view, customer tracking link, update history, quote link, and token rotation.
- [ ] Test quote acceptance and cancellation with disposable data. Payments/receipts are not implemented in the current source.
- [ ] Test services, gallery, reviews, contact links, account menu, settings, and no-data states.
- [ ] Test configured email with an approved recipient; a provider-accepted response does not prove inbox delivery. WhatsApp uses manual sharing.
- [ ] Verify production logs omit tokens, private notes, secrets, and full customer records.

## Backups and monitoring

- [x] Check the production Supabase Backups page: its Free plan does **not** include project backups (8 October 2026).
- [ ] Create a manual logical backup with the Supabase CLI or `pg_dump`, including data, before any production migration. The CLI's default `db dump` is schema-only; use its explicit data option as well. Store exports securely outside Git and verify that they can be restored.
- [ ] Plan a separate export of Storage objects; database dumps contain Storage metadata, not object contents.
- [ ] Schedule and test a restore in a separate project. Export data securely if the plan or retention policy requires it; protect exports as customer data.
- [ ] Configure an error monitoring provider and alert destination. No DSN or provider is included in source.
- [ ] Check Edge Function errors, Auth failures, and email delivery logs after launch.

## Google Calendar (STAGING PARTIALLY VERIFIED, rechecked 8 October 2026)

- **PASS:** Staging Calendar and three follow-up scheduler/server-grant migrations are applied with tracked versions; Calendar tables have RLS. `pg_net` is in the `extensions` schema.
- **PASS:** `google-calendar` and `google-calendar-callback` are deployed to staging; anonymous admin action and unsigned Cron requests are rejected.
- **PASS:** Foreign-origin CORS preflight receives no allow-origin header.
- **PASS (merged preview, synthetic smoke):** An authenticated admin opened the connected integration in Safari, tested the Google connection, synchronized one newly confirmed synthetic booking, and repeated the sync without changing its Google event link. The connected Vercel account still cannot inspect GiftHeaven team settings.
- **PASS:** Staging has a separate Google Cloud project, enabled Calendar API, Testing-mode OAuth client, connected approved test account, and selected `GiftHeaven Staging` calendar. Credentials remain in server-side secrets and refresh-token reference in Vault. The initial OAuth client secret was rotated and disabled.
- **PASS:** The five-minute staging reconciliation job uses a shared secret held by the Edge Function environment and Supabase Vault. It processed queued update and cancellation work and retried a synthetic `FAILED` row. The restored synthetic event is `SYNCED` with no error.
- **PASS:** Existing synthetic confirmed booking created one Google event with expected title, date, venue, and reminders. Repeated bulk sync created no duplicate. Time/venue/date changes and cancellation used the same Google event ID, and the fixture was restored to its original confirmed state.
- **PASS:** Database role checks deny anonymous Calendar connection access and deny a synthetic non-admin reading or changing connection, sync, or audit rows. Anonymous Calendar admin HTTP calls return 403; unsigned Cron returns 401.
- **BLOCKED:** A fresh enquiry through quotation acceptance has not yet been verified as the primary Calendar trigger. Live non-admin HTTP calls to `status`, `test`, and `sync-all` returned 403, but the remaining Calendar actions, disconnect/reconnect, and actual Google outage/recovery remain unverified. Do not deploy this integration to production yet.
- **BLOCKED:** Supabase security advisor still reports leaked-password protection disabled. The GiftHeaven organization is on the Free plan, which does not offer this feature. Use strong unique admin passwords and MFA; consider a Pro upgrade before production.

- [ ] Enable Google Calendar API and complete the production OAuth consent configuration.
- [ ] Register the exact production `google-calendar-callback` redirect URI in Google Cloud.
- [x] Apply the calendar migration and deploy both Google Calendar Edge Functions to staging first.
- [ ] Set separate production `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GOOGLE_CALENDAR_CRON_SECRET`, `PUBLIC_SITE_URL`, and `PUBLIC_SITE_ORIGIN` as server-only secrets. Staging credentials must not be reused.
- [x] Configure a Supabase Cron call with the cron secret stored in Vault; confirm queued changes process while the website is closed.
- [x] Connect the staging Google account and select one writable test calendar.
- [x] Test sync of an existing synthetic confirmed booking, date/time/venue update, stable Google event ID, cancellation marking, and reminders in Africa/Lusaka.
- [x] Test anonymous Calendar admin calls and unsigned Cron requests on staging; both were denied.
- [x] Test live non-admin HTTP calls to Calendar `status`, `test`, and `sync-all`; all returned 403. Database checks denied non-admin access to connection, sync, and audit rows.
- [ ] Test the remaining Calendar admin actions as a non-admin and inspect hosted browser responses for OAuth token exposure.
- [ ] Test disconnect and reconnection; confirm historical calendar events remain.
