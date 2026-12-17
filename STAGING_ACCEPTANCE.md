# Phase 6.1 staging acceptance

Verification window: 29–30 September 2026 (Africa/Lusaka).

**Decision: NOT READY FOR PRODUCTION DEPLOYMENT. PR #8 must remain open.**

Only `gifthaven-staging` (`kuyhrfmccocfikogxvvi`) was tested or changed. Production was not deployed or modified. Live API tests used the public key and genuine synthetic admin/non-admin password sessions. A temporary staging service-role key was used only for the explicitly approved creation of two synthetic Auth users, then deleted. No credentials or customer access tokens are included in this report.

## Verified live against staging

| Area | Result |
| --- | --- |
| Test identities | Synthetic admin has a matching `profiles.role = 'admin'` row. Synthetic non-admin authenticates successfully but has no profile/admin role. |
| Authentication | Both test identities authenticate through the password API. Wrong password, unknown email, and malformed credentials fail without a session. Sign-out clears the client session. |
| Three quotation RPCs | Anonymous and non-admin calls to `save_quotation_draft`, `send_quotation`, and `cancel_quotation` fail for valid quote IDs, a second customer's ID, and malformed IDs/payloads. Existing drafts and their empty item sets remained unchanged. Admin calls succeed. |
| Draft editing | Admin creates drafts, saves two items, edits quantities/descriptions, removes and adds items; totals and item counts match. Sent quotation content is immutable. |
| Public quotation | Correct safe customer data, first view changes SENT to VIEWED, first `viewed_at` survives subsequent reads. No unnecessary database IDs or author metadata. |
| Customer response | Accept sets ACCEPTED/accepted_at and CONFIRMED enquiry; decline sets DECLINED/declined_at without confirming the enquiry. Accepted history occurs once. Repeated same action succeeds without extra history; contradictory action returns 409. |
| Expired/cancelled | Historical synthetic expired quotation returns EXPIRED; expired and cancelled responses reject ACCEPT/DECLINE with 410. Expiry fixtures were date-based because `valid_until` is a date, not a timestamp. |
| Invalid links | Empty, truncated, random 64-character tokens fail safely for tracking and quotation lookup. |
| Enquiry privacy | Anonymous and non-admin reads cannot list enquiries, notes, updates, quotations, items, history, inspiration metadata, or profiles. Enquiry updates/deletions affect no rows. Profile self-escalation is rejected. |
| Tracking isolation | Each token resolves only its own reference/quotation; extra conflicting enquiry IDs are ignored. Hidden updates, internal-note sentinels, other-customer messages, email/phone, and author IDs are absent. |
| Rotation | Admin rotation invalidates the prior tracking token; the replacement works. Anonymous and non-admin rotation fails. |
| Direct RPC privacy | Anonymous/non-admin direct calls to the service-only tracking snapshot and public quotation database functions fail. Access is mediated by Edge Functions. Notification logs are private. |
| Storage | Fresh public submission with matching upload capability uploads and attaches a UUID-named PNG. Anonymous/non-admin listing, download and signing fail. Admin signed URL works then expires; public-bucket URL access fails. |
| Content management | Admin service create/edit/activate/deactivate, review create/approve/hide/delete, gallery upload/metadata edit/public read/delete work. Synthetic catalog rows were removed. Public visibility follows active/approved state. |
| Settings | Temporary safe tagline persisted and was publicly readable; original value restored. Non-admin settings writes affected no rows. |
| Submission | Fresh synthetic enquiries receive a unique reference and 64-hex tracking token; selected services persist. |
| Email | Admin request returns 503 / NOT_CONFIGURED. **Requires provider setup. No delivery claimed.** |
| Payments/receipts | Not implemented in this schema/application. Not tested and not claimed. |
| CORS | Configured staging origin receives its exact allow-origin value. Foreign origin receives no allow-origin grant. Authentication tests are independent of CORS. |

## Browser verification boundary

The hosted Vercel branch URL and existing deployment URL timed out from this computer. The Vercel connector also returned 403 because its token lacks access to the GiftHeaven team. Neither was bypassed or reported as a pass.

The **local production bundle connected to live staging**, rather than mock data, verified:

- Admin sign-in reaches the dashboard, shows staging data, and survives refresh.
- Enquiries, quotations, events, services, gallery, reviews, settings, and account routes render for admin.
- Non-admin sign-in displays “This account does not have administrator access” and signs out; direct protected links subsequently redirect to login. This is not a claim that a persisted non-admin browser session was injected/tested.
- Admin sign-out returns to login. Open Website has `target="_blank"` and `rel="noopener noreferrer"`.
- Home, services, gallery, about, contact, and `/plan-event` render; logged-out public navigation has no account menu.
- Admin enquiry detail separates internal notes from customer updates. Copy Customer Tracking Link opens the correct request. After logout, that link still loads and its quotation card opens the correct public quotation.
- Public accepted quotation has no horizontal overflow at 360, 430, 768, and 1440 pixel widths.

Hosted browser regression, the full UI quotation creation/response flow, broader responsive checks, and post-merge staging smoke tests remain required. Local preview success does not prove the hosted deployment.

## Fixes from acceptance

1. Tracking previously always returned `quotation: null`. It now returns only the matching published quotation's number, safe status, and relative customer link. Drafts remain hidden. The Edge Function validates and re-projects the summary and rejects arbitrary link destinations.
2. Tracking renders a quotation card and customer-friendly quotation status. Confirmed/completed/cancelled enquiry states retain precedence.
3. Expiry uses the same inclusive calendar-date rule as existing quotation RPCs. Two additive migrations preserve staging migration history.
4. `/plan-event` redirects to the existing `/plan-your-event` route.

## Edge Function authorization

| Function | Model | Verification |
| --- | --- | --- |
| get-customer-tracking | PUBLIC TOKEN-BASED | Strict 256-bit token syntax, matching single enquiry, explicit safe projection; draft excluded. |
| get-public-quotation | PUBLIC TOKEN-BASED | Strict token validation; service-only database RPC; safe quotation projection. |
| respond-to-quotation | PUBLIC TOKEN-BASED | Token and ACCEPT/DECLINE validation; row-locked transitions, idempotency and terminal-state checks. |
| send-customer-update | ADMIN AUTHENTICATED | JWT validated with Auth, then database profile role; anonymous 401, non-admin 403. Recipient/message loaded server-side. |

All use explicit CORS origins and safe public errors. No service-role key is present in frontend code. Public quotation functions log error code/name rather than request tokens or full records. No webhook/payment functions exist.

## Security advisor

- All 14 public application tables retain RLS.
- `event-inspiration` remains private; `gallery` remains public intentionally.
- `rls_auto_enable()` execute privileges remain false for both anon and authenticated.
- Three quotation SECURITY DEFINER warnings remain. They are intentional authenticated entry points with internal authorization, **not authentication-only permissions**. Every function first calls `private.is_admin()`, which checks the current `auth.uid()` against `profiles.role = 'admin'`, with a fixed empty search path. Live non-admin calls fail before mutations; admin operations work. Do not remove these guards.
- Leaked-password protection is disabled. This is a real configuration hardening finding requiring review before production, not a false positive.

References: [SECURITY DEFINER advisor guidance](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable), [password protection guidance](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

## Local checks

- TypeScript: passed.
- Database/handler tests: 28 passed, including draft hiding, quotation projection allowlist, invalid paths, and inclusive validity-date regression.
- Production build: passed. Existing main/PDF chunk-size warnings remain.
- Lint: no lint script is configured.
- No tracked environment secrets or synthetic credentials/tokens added. Temporary test credentials remain outside the repository for acceptance continuation.

## Remaining merge and production gates

1. Restore/reverify hosted staging reachability and complete hosted admin/non-admin, quotation, enquiry, tracking, and responsive regression.
2. Verify PR #8 CI and staging preview for the new commit. Previous green checks do not cover these changes.
3. Complete WhatsApp UI share/open verification; source uses the customer number and public tracking/quotation links, but delivery is never implied.
4. Resolve the disabled leaked-password protection finding or document the production plan/accepted risk explicitly.
5. Only after all critical gates pass, merge PR #8 into develop, record the merge SHA, update local develop, and run the requested post-merge smoke tests.
6. Email delivery requires provider configuration. Payments and receipts remain outside the implemented feature set.

No production deployment is authorized by this acceptance task.
