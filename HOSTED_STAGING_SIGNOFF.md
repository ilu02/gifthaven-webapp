# Phase 6.2 hosted staging sign-off

Assessment date: 2 October 2026 (Africa/Lusaka).

**Classification: C. NOT READY FOR PRODUCTION.** This is an incomplete hosted acceptance report, not production approval. No merge or production mutation was performed.

## Source and checks

Branch: `feature/production-readiness`. Current documentation commit: `9548cb9c3162d69f48d3dd52bff8e0d4fae5d550`; code candidate: `e2ebd18c24c950559b39e22b65cd69b2313bf495`. PR #8 targets develop and remains OPEN. Remote develop was last verified as `8e0605b2c46e7ecd7950d7d764dd8215ae70ccae`.

GitHub CLI authentication now works. The exact candidate has all three reported checks successful:

- Frontend checks / check: https://github.com/ilu02/gifthaven-webapp/actions/runs/36640148863/job/109650247763
- Vercel: https://vercel.com/giftheaven/gifthaven-staging/8zMZmcrK991PuQ1NUWCfcrqL83a9
- Vercel Preview Comments.

The documentation commit `9548cb9` subsequently passed the same three checks. Local TypeScript, all 28 database/handler tests, and production build passed again. No lint script configured. Existing main/PDF bundle-size warnings remain. New commits require fresh checks.

## Hosted access and environment boundary

Canonical branch preview: https://gifthaven-staging-git-feature-production-readiness-giftheaven.vercel.app/

Candidate preview: https://gifthaven-staging-k3vhxg0l5-giftheaven.vercel.app/

The candidate homepage was observed in the signed-in browser on 30 September. Unauthenticated HTTP access to the candidate returned a Vercel SSO redirect. Chrome sign-in restored hosted browser access on 1 October. The canonical branch preview loaded, and its observed requests went only to `kuyhrfmccocfikogxvvi.supabase.co` for public settings, services and reviews. The synthetic admin signed in, survived refresh, and rendered dashboard, enquiries, quotations, events, services, gallery, reviews, settings and account. Sign-out worked. The synthetic non-admin received “This account does not have administrator access,” and direct access to eight admin routes returned to sign-in without admin navigation. Backend non-admin denials remain separately evidenced in STAGING_ACCEPTANCE.md.

The hosted public enquiry wizard reached its final review step with synthetic date, 20 guests, Dinner Setup and Flowers selected, and no image. Browser file upload failed because Chrome extension file URL access was disabled. The user enabled that permission on 2 October, but the browser connector then could not load its request-header policy and released the tab; the form returned to step 1 before submission. **No hosted enquiry submission or image upload is claimed.** The prior live API submission/upload tests remain valid but do not substitute for hosted UI acceptance. Full quotation/tracking, WhatsApp opening, responsive coverage and accessibility checks are still incomplete.

Vercel connector lists no accessible teams. Requests for `giftheaven` return 403 and identify missing scope `giftheaven`, team `team_0C1Lj3lw6Akd71zYfOYqOoYX`. This is an authorization issue, not proof that deployment failed. No protection was disabled and no share/bypass token created.

Recovery: reconnect the Vercel plugin using the account with access to GiftHeaven and authorize that existing team scope. Alternatively, use an already authorized Vercel dashboard session to inspect gifthaven-staging's deployment and Preview environment variables. Restart Chrome after the extension permission change and reopen the protected preview if browser control still cannot load its request policy. Do not publish private credentials in chat. GitHub connector still cannot read this private repository, but the authenticated GitHub CLI verified checks before the latest browser failure.

Observed hosted public requests target only staging project `kuyhrfmccocfikogxvvi`. Vercel environment-variable settings remain uninspected because the connector lacks team access. Verify browser-safe key/project pairing, canonical `VITE_SITE_URL`, CORS origin and absence of server secrets before synthetic hosted submissions.

## Security and configuration

Fresh staging queries confirm ten migrations, four ACTIVE Edge Functions, RLS on all 14 public application tables, private event-inspiration and intentionally public gallery storage. Security advisor reports only the same three guarded quotation-function warnings plus disabled leaked-password protection. The old automatic-RLS helper warning remains absent.

The three functions preserve `private.is_admin()` checks. Phase 6.1 live anonymous/non-admin denials and admin successes remain the evidence; no guards were removed to silence the advisor.

Supabase organization metadata confirms Free plan. Leaked-password protection requires Pro or above: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection . It cannot be enabled on this plan. Risk: reused/compromised passwords are not screened by this control. Mitigation: unique long password-manager-generated admin credentials, no password reuse, limited admin accounts, and consideration of an enforced MFA implementation in a separately scoped change. These are not equivalent to leaked-password screening. **Release-risk acceptance is pending; no upgrade or acceptance is assumed.**

Email remains reported NOT_CONFIGURED from Phase 6.1; no delivery was attempted or claimed in this phase. Payments/receipts do not exist and are outside scope. No production secrets or resources were read or modified as part of production preparation because the preceding gates have not passed.

## Remaining gates

1. Recover a working hosted browser and Vercel team configuration access.
2. Verify deployed environment targets staging only and shared URLs use its canonical HTTPS origin.
3. Complete every requested hosted admin/non-admin, enquiry, tracking, quotation, notes/update and content-management flow, including accept/decline/terminal-state behavior.
4. Verify WhatsApp links by opening without sending; test widths 360/430/768/1024/1440 and keyboard/focus/labels.
5. Resolve leaked-password protection by plan change or explicit accepted-risk decision. Verify operational abuse controls, backups and monitoring before broad launch.
6. Recheck CI for final PR head, merge only after critical gates pass, record SHA/time, deploy merged develop to staging and smoke-test it.
7. Only then review production configuration/migrations/functions/admin/domain, deploy a merged approved release, and perform production smoke/security tests.

Post-merge deployment, post-merge smoke, production Supabase setup, production frontend deployment, production URL, production smoke and production security sign-off are all **BLOCKED / not performed**. Email absence is not itself a release blocker if clearly disabled. Payments absence is not a blocker when excluded from scope.
