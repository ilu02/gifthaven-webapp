# GiftHeaven production checklist

This is an operator checklist, not a claim that the hosted project is ready. Use a staging Supabase project and test data before changing the live project.

## Verified status, 2 October 2026

Statuses apply only to the stated environment. An unchecked item below is not a pass.

| Area | Status | Evidence / remaining action |
| --- | --- | --- |
| Local TypeScript, 28 automated tests, production build | PASS | Rerun during Phase 6.2. Existing bundle-size warnings remain. |
| Lint | NOT CONFIGURED | No lint script exists. |
| Candidate CI at `9548cb9` | PASS | Frontend checks/check, Vercel, Vercel Preview Comments successful for that exact SHA; recheck every new commit. |
| Staging schema/functions | PASS | Ten tracked migrations; four ACTIVE functions. |
| Staging RLS/storage configuration | PASS | 14/14 application tables have RLS; inspiration private; gallery public intentionally. |
| Staging API authorization/isolation | PASS | Phase 6.1 live synthetic-user tests; see STAGING_ACCEPTANCE.md. This does not substitute for hosted UI tests. |
| Hosted staging sign-off | BLOCKED | Chrome verified admin login/routes, non-admin denial and staging Supabase target. Enquiry wizard reached review, but browser file permission/connection reset before submission; quotation/tracking and responsive tests remain. |
| Vercel configuration inspection | BLOCKED | Connector has no accessible teams and lacks `giftheaven` scope. Reconnect with the correct account/team. |
| Leaked-password protection | BLOCKED | Free plan; feature requires Pro. Upgrade or obtain explicit documented release-risk acceptance. No upgrade purchased. |
| Email | NOT CONFIGURED | Requires provider/verified sender; keep configuration-required UI and truthful errors. |
| Payments and receipts | NOT APPLICABLE | Not implemented and excluded from release claims. |
| WhatsApp UI/open verification | BLOCKED | Requires hosted browser access; no delivery claimed. |
| Merge and post-merge staging | BLOCKED | PR #8 remains open until hosted critical gates pass. Deploy/test merged develop separately. |
| Production config, migrations, functions, domain, admin | BLOCKED | Review/apply only after post-merge staging passes. Production untouched. |
| Production deployment/smoke/security | BLOCKED | No approved deployment or production URL established by this workflow. |
| Monitoring | NOT CONFIGURED | Provider and alert destination still required. |
| Backups, restore rehearsal, abuse controls, real content | BLOCKED | Operational readiness must be verified before broad launch; no schedule or protection claimed. |

See [HOSTED_STAGING_SIGNOFF.md](HOSTED_STAGING_SIGNOFF.md) for access recovery and [README.md](README.md#rollback) for rollback limitations.

## Before deployment

- [ ] Confirm `develop` includes the intended features and review the production-readiness PR.
- [ ] Replace placeholder business details and verify permission to publish portfolio photos and reviews.
- [ ] Run `npm ci`, `npm run typecheck`, `npm test`, and `npm run build` in `frontend/`.

## Supabase and migrations

- [ ] Create or select the production Supabase project; preserve a separate staging project.
- [ ] Compare `supabase migration list` with tracked `supabase/migrations/`; reconcile any manually applied changes.
- [ ] Review `supabase db push --dry-run` against staging, apply there, test, then apply to production. Never reset the linked production database.
- [ ] Verify RLS and grants on `profiles`, `enquiries`, `enquiry_notes`, `customer_updates`, `quotations`, `business_settings`, and other private tables.
- [ ] Confirm an anonymous and an ordinary authenticated user cannot read or modify private data.

## Storage

- [ ] Verify the inspiration bucket remains private and public customers cannot read other customers' uploads.
- [ ] Verify gallery policies permit only authorized admins to upload and change photos.
- [ ] Check file-size and MIME restrictions, signed URL expiry, and image ownership/consent.

## Edge Functions

- [ ] Deploy tracked functions only after required migrations: `get-customer-tracking`, `send-customer-update`, `get-public-quotation`, `respond-to-quotation`.
- [ ] Set function secrets through Supabase, never Vite. Configure `PUBLIC_SITE_URL` and `PUBLIC_SITE_ORIGIN` for the actual HTTPS site where used.
- [ ] Test malformed, expired, rotated, and cross-customer tokens. Confirm safe errors and no internal notes.
- [ ] Add server-side abuse controls for public token endpoints and public enquiry submission before broad launch. Client-only throttling is insufficient.
- [ ] Verify function CORS against production and local origins; set `PUBLIC_SITE_ORIGIN` for the deployed HTTPS frontend. Unknown origins must not receive a CORS allow-origin header.

## Frontend and environment

- [ ] Deploy `frontend/` to Vercel. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_SITE_URL` (HTTPS origin). Do not set service-role or provider secrets with `VITE_`.
- [ ] Confirm deployment commit authors use an email verified on the linked GitHub account (the GitHub private `users.noreply.github.com` address is suitable); Vercel may block previews it cannot attribute.
- [ ] Verify direct refresh of `/admin`, `/track/:token`, and `/quote/:token` works through `frontend/vercel.json` rewrite.
- [ ] Check mobile and desktop layouts, loading/empty/error states, keyboard focus, and image quality.
- [ ] Enter business settings at `/admin/settings`; verify phone, WhatsApp, email, address, social links, quote terms, deposit, and payment instructions.

## Auth, domain and security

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

- [ ] Confirm the actual Supabase plan's database backup schedule and retention in the dashboard. Do not assume backups are enabled.
- [ ] Schedule and test a restore in a separate project. Export data securely if the plan or retention policy requires it; protect exports as customer data.
- [ ] Configure an error monitoring provider and alert destination. No DSN or provider is included in source.
- [ ] Check Edge Function errors, Auth failures, and email delivery logs after launch.

## Google Calendar (STAGING PARTIALLY VERIFIED, checked 6 October 2026)

- **PASS:** Staging Calendar and three follow-up scheduler/server-grant migrations are applied with tracked versions; Calendar tables have RLS. `pg_net` is in the `extensions` schema.
- **PASS:** `google-calendar` and `google-calendar-callback` are deployed to staging; anonymous admin action and unsigned Cron requests are rejected.
- **PASS:** Foreign-origin CORS preflight receives no allow-origin header.
- **PASS:** The Calendar feature branch preview builds on Vercel. An authenticated admin used the hosted integrations UI for OAuth connection, calendar selection, connection test, and bulk sync. Scoped Vercel team API requests still return 403.
- **PASS:** Staging has a separate Google Cloud project, enabled Calendar API, Testing-mode OAuth client, connected approved test account, and selected `GiftHeaven Staging` calendar. Credentials remain in server-side secrets and refresh-token reference in Vault. The initial OAuth client secret was rotated and disabled.
- **PASS:** The five-minute staging reconciliation job uses a shared secret held by the Edge Function environment and Supabase Vault. It processed queued update and cancellation work and retried a synthetic `FAILED` row. The restored synthetic event is `SYNCED` with no error.
- **PASS:** Existing synthetic confirmed booking created one Google event with expected title, date, venue, and reminders. Repeated bulk sync created no duplicate. Time/venue/date changes and cancellation used the same Google event ID, and the fixture was restored to its original confirmed state.
- **PASS:** Database role checks deny anonymous Calendar connection access and deny a synthetic non-admin reading or changing connection, sync, or audit rows. Anonymous Calendar admin HTTP calls return 403; unsigned Cron returns 401.
- **BLOCKED:** A fresh enquiry through quotation acceptance has not yet been verified as the primary trigger. Live authenticated non-admin HTTP calls to every Calendar action, disconnect/reconnect, and actual Google outage/recovery remain unverified. Do not deploy this integration to production yet.
- **BLOCKED:** Supabase security advisor still reports leaked-password protection disabled. The GiftHeaven organization is on the Free plan, which does not offer this feature. Use strong unique admin passwords and MFA; consider a Pro upgrade before production.

- [ ] Enable Google Calendar API and complete the production OAuth consent configuration.
- [ ] Register the exact production `google-calendar-callback` redirect URI in Google Cloud.
- [x] Apply the calendar migration and deploy both Google Calendar Edge Functions to staging first.
- [ ] Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GOOGLE_CALENDAR_CRON_SECRET`, `PUBLIC_SITE_URL`, and `PUBLIC_SITE_ORIGIN` as server-only secrets in each environment.
- [x] Configure a Supabase Cron call with the cron secret stored in Vault; confirm queued changes process while the website is closed.
- [x] Connect the staging Google account and select one writable test calendar.
- [x] Test sync of an existing synthetic confirmed booking, date/time/venue update, stable Google event ID, cancellation marking, and reminders in Africa/Lusaka.
- [ ] Test anonymous and non-admin rejection for calendar admin actions and ensure no OAuth token appears in browser responses or storage.
- [ ] Test disconnect and reconnection; confirm historical calendar events remain.
