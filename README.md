# GiftHeaven web app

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

There is no admin login or dashboard in Phase 2. Admin roles can later be assigned to known Supabase Auth users by a trusted project administrator. Before accepting public enquiries in production, add an abuse-control measure such as CAPTCHA or rate limiting and test the policies against a real project. Do not add the `private` schema to Supabase's exposed API schemas; the public RPC wrappers call its limited internal functions.

The SQL migration installs the 12 starting services, and `supabase/seed.sql` repeats those rows idempotently for local resets. It contains no customer data. A local `supabase db reset` reapplies the migration and then the seed; never run `db reset --linked` against a project containing real enquiries.

### Test an enquiry after connecting Supabase

1. Link the development project, confirm the initial migration is present, and set the public URL and publishable key in `frontend/.env`.
2. Start the frontend and confirm active services load on Home, Services and Step 3 of Plan Your Event.
3. Submit a test event with at least one service and one small JPG, PNG or WebP image. The confirmation should show a six-character request reference.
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
| `supabase/functions/` | Token-checked customer quotation endpoints. |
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

The two Phase 4 migrations are `20260924000000_quotations_events.sql` and `20260924010000_save_quotation_draft.sql`. They create `quotations`, `quotation_items`, `quotation_status_history` and `enquiry_notes`, plus admin RLS and narrowly granted RPCs. Both migrations and both functions have already been applied/deployed to project `skcoyeudhwcxjmufheje`. The dashboard labels its `main` branch **PRODUCTION**, so treat this project as live until the owner creates or confirms a separate development environment. Future production projects need the same migrations and functions deployed independently. Keep `private` out of exposed API schemas. The functions use Supabase's server-side `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`; these secrets must stay in the Edge Function environment. If the project requires one allowed browser origin, set the optional server-side `PUBLIC_SITE_ORIGIN` secret to the deployed website origin. The frontend uses only the existing `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and optional `VITE_WHATSAPP_NUMBER`. No new frontend secret is needed.

Before going live, create the first admin as described above, confirm the frontend host rewrites `/quote/:token` to `index.html`, replace any draft terms with owner-approved text, and share a sent quote link from the final website domain. A local-development link points to localhost and will not work for a customer on another device. Never put a service-role key in `frontend/.env` or a `VITE_` variable. The quote token grants access to one quotation, so send it only to the intended customer. Avoid copying token links into public posts or analytics events. Consider expiry dates and abuse controls before public launch.

### Test the workflow

1. With an admin account, open an enquiry and create a quotation. Add two items, save, and compare saved totals against the preview and PDF.
2. Send the quotation, copy the secure link, and open it in a private browser. Check that `VIEWED` and its timestamp appear in admin. Test PDF download and print.
3. Accept the quote. Check that it becomes `ACCEPTED`, the enquiry becomes `CONFIRMED`, and it appears under Upcoming Events. Repeat acceptance to verify it remains confirmed.
4. Use a separate disposable quotation to test decline, another with a past expiry date to test expiry, and another to test cancellation. Confirm invalid tokens reveal no customer details.
5. Check anonymous access to the four new tables and their admin-only operations. Add an internal note and verify the public quotation response never includes it. Test the mobile quotation page and admin editor.

The Git workflow remains `develop` → `feature/*` → pull request back to `develop`; do not merge an untested quotation branch directly into `main`.
