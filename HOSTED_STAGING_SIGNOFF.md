# Phase 6.2 hosted staging sign-off

Assessment date: 1 October 2026 (Africa/Lusaka).

**Classification: C. NOT READY FOR PRODUCTION.** This is an incomplete hosted acceptance report, not production approval. No merge or production mutation was performed.

## Source and checks

Branch: `feature/production-readiness`. Code candidate: `e2ebd18c24c950559b39e22b65cd69b2313bf495`. Working tree was clean before documentation updates. PR #8 targets develop and remains OPEN. Remote develop is `8e0605b2c46e7ecd7950d7d764dd8215ae70ccae`.

GitHub CLI authentication now works. The exact candidate has all three reported checks successful:

- Frontend checks / check: https://github.com/ilu02/gifthaven-webapp/actions/runs/36640148863/job/109650247763
- Vercel: https://vercel.com/giftheaven/gifthaven-staging/8zMZmcrK991PuQ1NUWCfcrqL83a9
- Vercel Preview Comments.

Local TypeScript, all 28 database/handler tests, and production build passed again. No lint script configured. Existing main/PDF bundle-size warnings remain. Documentation follow-ups require fresh checks against their own commit.

## Hosted access and environment boundary

Canonical branch preview: https://gifthaven-staging-git-feature-production-readiness-giftheaven.vercel.app/

Candidate preview: https://gifthaven-staging-k3vhxg0l5-giftheaven.vercel.app/

The candidate homepage was observed in the signed-in browser on 30 September. Unauthenticated HTTP access to the candidate returned a Vercel SSO redirect. On 1 October, browser navigation and focus commands continued timing out. Therefore hosted login, non-admin denial, full enquiry/quotation/tracking flows, WhatsApp opening, responsive coverage and accessibility checks are **BLOCKED**, not passed. Prior local-preview and live API results are recorded separately in STAGING_ACCEPTANCE.md.

Vercel connector lists no accessible teams. Requests for `giftheaven` return 403 and identify missing scope `giftheaven`, team `team_0C1Lj3lw6Akd71zYfOYqOoYX`. This is an authorization issue, not proof that deployment failed. No protection was disabled and no share/bypass token created.

Recovery: reconnect the Vercel plugin using the account with access to GiftHeaven and authorize that existing team scope. Alternatively, use an already authorized Vercel dashboard session to inspect gifthaven-staging's deployment and Preview environment variables. Reopen the browser; if control still fails, explicitly select Chrome for the test run. Do not publish private credentials in chat. GitHub connector still cannot read this private repository, but the authenticated GitHub CLI can verify checks.

Hosted environment variables and the deployed bundle's actual Supabase target still require verification in this phase. Expected staging project is `kuyhrfmccocfikogxvvi`; never treat a page rendering as proof of backend target. Verify browser-safe key/project pairing, canonical `VITE_SITE_URL`, CORS origin and absence of server secrets before synthetic hosted submissions.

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
