# Phase 7 verification

Verified locally on 3 October 2026. No hosted database migration or production deployment
was performed during this phase.

| Check | Result | Evidence and scope |
|---|---|---|
| TypeScript | PASS | `npm run typecheck` in `frontend` |
| Database, handlers and helpers | PASS | 42 tests via `npm test`; tracked migrations run in PostgreSQL/PGlite with synthetic Supabase-owned auth/storage schemas |
| Browser regression | PASS | 21 Playwright tests, isolated installed Chrome, intercepted synthetic backend responses |
| Responsive | PASS locally | 360, 430, 768, 1024, 1440 px across customers, history, tasks, suppliers and event preparation; no horizontal page overflow |
| Accessibility spot checks | PASS locally | Labeled task forms, focusable inputs, native confirmation dialog Escape behavior, mobile navigation closes after selection, text statuses/priorities |
| Production build | PASS | `npm run build`; existing main/PDF bundle size warnings remain |
| Lint | NOT CONFIGURED | No lint script exists |
| Git security review | PASS | No new environment files, credentials, private exports or real customer fixtures; changed-file secret pattern scan and `git diff --check` clean |
| Hosted Phase 7 authorization/UI | NOT RUN | Migration must be applied to staging before testing hosted flows |

Database assertions cover conservative backfill and timestamp preservation, server-side
customer linking, contact ambiguity, RLS on all seven new tables, anonymous privilege
revocation, non-admin reads/writes/RPC denial, admin CRUD, completion timestamps,
assignment lifecycle, checklist transaction rollback/idempotency, event completion,
invoker-view protection and safe public tracking/quotation projections.

Browser tests cover task add/edit/complete/delete, assignment/deadline controls, template
creation/application, requirements, supplier linking and costs, manual readiness,
incomplete-task completion confirmation, CRM notes and supplier creation/deactivation.
Existing tests cover public routes and enquiry submission, tracking states/rotation,
customer updates, settings, account menus, protected routes and logout. Backend mocks
are UI test fixtures, not evidence that a hosted Supabase project has this migration.

Before release: apply `20261003180950_event_operations_crm.sql` to staging, review CRM
backfill links, verify the summary views and checklist RPC through PostgREST, and rerun
admin/non-admin/anonymous and public-token tests against the deployed environment.
Verify signed inspiration access and quotation acceptance with Phase 7 enabled.
No staff role, calendar dependency, payments, receipts or email-provider setup was added.
